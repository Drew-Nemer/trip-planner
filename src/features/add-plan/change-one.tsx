"use client";

import { unstable_rethrow } from "next/navigation";
import {
  startTransition,
  useEffect,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { isSignalGone, saved, withSignal } from "@/components/save-failed";
import { backInLine, quoted, useKeptLine } from "@/components/use-kept";
import { useLasting } from "@/components/use-lasting";
import type { Now } from "@/components/use-now";
import {
  type Changed,
  changePlan,
  putBackPlans,
} from "@/features/itinerary/change-actions";
import {
  changedWords,
  clashWith,
  firstOf,
  type PlanBefore,
  type PlanChange,
  type PlanFields,
  settle,
} from "@/features/itinerary/change-plan";
import { looseTimeStart } from "@/features/itinerary/loose-time";
import { toClock } from "@/features/itinerary/slots";
import { type Hearing, hear } from "@/features/telling/actions";
import { isInOwnWords } from "@/features/telling/by-rules";
import { apartFor } from "@/features/who-goes/who-goes";
import type { Activity } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import type { AddingTo } from "./add-panel";
import styles from "./add-panel.module.css";
import { BackHeading } from "./back-heading";
import type { Around } from "./day-in-line";
import type { When } from "./draft";
import { CheckList, fetchList } from "./late-list";
import {
  IS_FULL,
  LONG_READ_MS,
  NO_SIGNAL,
  NOT_A_BOOKING,
  NOT_READ,
  type Note,
  NoteLine,
  OpenOutfit,
  readingWords,
  SAID_MORE,
  whyNot,
} from "./note-line";
import { DayChip, TimeChip } from "./plan-chips";
import { goesOn, isSameWords } from "./same-words";
import type { OnSending } from "./still-saving";
import { nameOnDay, whenOfPlan } from "./to-change";
import { isShortPaste, MOST_LETTERS, TypedLine } from "./typed-line";
import type { Saved } from "./way";
import { PlanPicture } from "./which-plan";

const NOT_CLEAR = "That wasn’t clear. Say a day, a time or a new name.";

/** What a picked time makes of a plan. */
function changeTo(when: When | null): PlanChange {
  if (when && "at" in when) return { start_time: toClock(when.at) };
  const at = when && "part" in when ? looseTimeStart(when.part) : null;
  return { start_time: null, place_at: at };
}

/**
 * One plan, and what is different about it: said in her own words, which come
 * back to be looked over, or tapped, which is saved at once. Whatever she says
 * here is about this plan, so its name is never needed.
 */
export function ChangeOne({
  plan,
  around,
  now,
  who,
  hasUndo,
  onSending,
  onDone,
  onBack,
  onLeave,
  onPasted,
  ...to
}: Pick<
  AddingTo,
  "spaceKey" | "tripId" | "people" | "bags" | "placed" | "home" | "planned"
> & {
  plan: Activity;
  around: Around;
  now: Now;
  /** Whose things are meant, by id. */
  who: string | null;
  /** What was last changed can still be taken back. */
  hasUndo: boolean;
  onSending: OnSending;
  /** With what puts her words back in the line, for Undo. */
  onDone: (did: Saved, bringBack: () => void) => void;
  onBack: () => void;
  /** Closes the panel, on the way to another page. */
  onLeave: () => void;
  /** Reads a booking that was copied whole. False when it is none. */
  onPasted: (raw: string) => Promise<boolean>;
}) {
  const { spaceKey, tripId, people } = to;
  const { days } = around;
  const part = `change-${plan.id}`;
  const [text, setText] = useKeptLine(part);
  const [note, setNote] = useState<Note | null>(null);
  const [hearing, setHearing] = useState<Hearing | null>(null);
  const [isListening, startListening] = useTransition();
  const isLongRead = useLasting(isListening, LONG_READ_MS);
  const line = useRef<HTMLTextAreaElement>(null);
  // In the same moment as the tap on the plan, or a phone won't bring its
  // keyboard up.
  useEffect(() => line.current?.focus(), []);

  const [shown, show] = useOptimistic(
    plan,
    (now, set: Partial<PlanFields>) => ({ ...now, ...set }),
  );
  const [, startSaving] = useTransition();
  /** What was tapped since the last notice went: one Undo takes back all. */
  const round = useRef<{ was: Activity; before: PlanBefore[] }>(null);

  function change(wanted: PlanChange) {
    // As the server settles it, which knows the trip's days as well.
    const settled = settle(shown, wanted, {
      start_date: days[0],
      end_date: days[days.length - 1],
    });
    if (!settled.ok) return setNote(settled.error);
    if (Object.keys(settled.set).length === 0) return;
    setNote(null);
    if (!hasUndo) round.current = null;
    round.current ??= { was: shown, before: [] };
    const mine = round.current;
    const is = { ...shown, ...settled.set };
    startSaving(async () => {
      show(settled.set);
      const made: { did: Changed | null } = { did: null };
      const end = onSending(`the change to ${plan.title}`);
      const worked = await saved(async () => {
        made.did = await changePlan(
          spaceKey,
          plan.id,
          wanted,
          undefined,
          plan.notes ?? "",
        );
      });
      end(worked);
      if (!made.did) return;
      if (!made.did.ok) return setNote(made.did.error);
      mine.before.push(made.did.before);
      const clash = clashWith(is, to.planned, apartFor(people));
      onDone(
        {
          words: changedWords(mine.was, is, {
            clash: clash?.title ?? null,
            ended: made.did.ended,
          }),
          undo: () => putBackPlans(spaceKey, firstOf(mine.before)),
        },
        () => {},
      );
    });
  }

  function listen() {
    if (text.trim() === "") return line.current?.focus();
    setNote(null);
    startListening(async () => {
      try {
        let words = text;
        for (const isAgain of [false, true]) {
          const said = words;
          const [heard] = await withSignal(() =>
            Promise.all([
              hear(spaceKey, tripId, said, {
                near: plan.day,
                now,
                who,
                about: plan.id,
              }),
              fetchList(),
            ]),
          );
          words = line.current?.value ?? said;
          if (isSameWords(said, words)) return take(heard);
          // More was said in the meantime, so Next is for all of it.
          if (isAgain || !goesOn(said, words)) break;
        }
        setNote({ hint: SAID_MORE });
      } catch (error) {
        unstable_rethrow(error);
        setNote(isSignalGone(error) ? NO_SIGNAL : NOT_READ);
      }
    });
  }

  function take(heard: Hearing) {
    if (heard.heard.length > 0) return startTransition(() => setHearing(heard));
    const said = whyNot(heard, text, NOT_CLEAR);
    setNote(said);
    if (typeof said !== "string" && "answer" in said) setText("");
  }

  if (hearing) {
    return (
      <CheckList
        hearing={hearing}
        around={around}
        people={people}
        bags={to.bags}
        spaceKey={spaceKey}
        tripId={tripId}
        placed={to.placed}
        home={to.home}
        onSending={() => onSending(quoted(text))}
        onSaved={(did, left) => {
          round.current = null;
          setText(left);
          setHearing(null);
          onDone(did, () => backInLine(part, text));
        }}
        onLeave={() => setHearing(null)}
      />
    );
  }
  const name = nameOnDay(shown);
  return (
    <>
      <BackHeading
        picture={<PlanPicture plan={shown} className="mr-2 size-10" />}
        onBack={onBack}
      >
        {name}
      </BackHeading>
      <form
        className={styles.line}
        onSubmit={(event) => {
          event.preventDefault();
          listen();
        }}
      >
        <TypedLine
          ref={line}
          text={text}
          label={`What is different about ${plan.title}`}
          placeholder="What’s different?"
          onDone={listen}
          onPaste={(event) => {
            const raw = event.clipboardData.getData("text");
            if (isShortPaste(raw) || isInOwnWords(raw)) return;
            // The booking of this plan, most likely: read as one on the phone.
            event.preventDefault();
            void onPasted(raw).then((isRead) => {
              if (!isRead) setNote(NOT_A_BOOKING);
            });
          }}
          onChange={({ target: { value } }) => {
            setText(value);
            setNote(value.length >= MOST_LETTERS ? { hint: IS_FULL } : null);
          }}
        />
        {text.trim() !== "" && (
          <button type="submit" className={styles.add} disabled={isListening}>
            Next
          </button>
        )}
      </form>
      {isListening ? (
        <p
          aria-live="polite"
          className="flex min-h-11 items-center px-1 text-sm font-semibold text-muted-foreground"
        >
          {readingWords(isLongRead)}
        </p>
      ) : (
        <div className="flex flex-wrap gap-1.5">
          <DayChip
            day={shown.day}
            days={days}
            onPick={(day) => day && change({ day })}
          />
          <TimeChip
            when={whenOfPlan(shown)}
            onPick={(when) => change(changeTo(when))}
          />
        </div>
      )}
      {note && <NoteLine note={note} />}
      {note && typeof note !== "string" && "locked" in note && (
        <OpenOutfit
          href={routes.outfit(spaceKey, tripId, note.locked)}
          onLeave={onLeave}
        />
      )}
    </>
  );
}
