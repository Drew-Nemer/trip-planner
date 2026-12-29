"use client";

import {
  CalendarClock,
  Check,
  ChevronDown,
  ChevronRight,
  ListChecks,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { Sheet } from "@/components/sheet";
import type { TravelMode } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import type { ActionResult } from "@/lib/forms";
import { setEntryReady } from "./actions";
import { ActivityForm } from "./activity-form";
import type { BeforeYouGo } from "./before-you-go";
import { setCheckQuiet, setPlanTimes } from "./check-actions";
import { findingHref, type TripFinding } from "./finding";
import type { OpenDay } from "./fits";
import type { TripFix } from "./fixes";

const SUMMARY =
  "flex cursor-pointer list-none items-center gap-3 transition-colors hover:bg-accent focus-visible:-outline-offset-4 [&::-webkit-details-marker]:hidden";
const HEADING = "px-4 pt-3 text-sm font-medium text-muted-foreground";
const LINE =
  "flex min-h-11 items-center gap-3 px-4 transition-colors hover:bg-accent focus-visible:-outline-offset-4 active:bg-accent";
const BUTTON =
  "press min-h-11 cursor-pointer rounded-full px-4 text-sm font-semibold disabled:cursor-default disabled:opacity-60";
const FIX = `${BUTTON} as-typed bg-brand-soft text-brand hover:bg-brand-soft/70`;

/** What the card needs to put something right from where it stands. */
type Settling = {
  spaceKey: string;
  tripId: string;
  /** The Plan page, such as `routes.trip(spaceKey, tripId)`. */
  planHref: string;
  /** Saves a new plan, for something that is missing. */
  onAdd: (formData: FormData) => Promise<ActionResult>;
  tripMode: TravelMode;
};

/** What was just settled. It keeps its place in the list until that closes. */
type Settled = {
  finding: TripFinding;
  /** Where it stood in the list. */
  at: number;
  /** "Ticket in hand". */
  words: string;
  undo: () => Promise<boolean>;
};

/**
 * One calm line that says whether anything on the trip still needs a look.
 * Tapping it opens the list. Each thing opens its plan, offers the one change
 * that would settle it, and can be told it is fine, which is the end of it.
 * It is folded to begin with, and gives no score.
 */
export function BeforeYouGoCard({
  block,
  openTimes,
  ...settling
}: { block: BeforeYouGo; openTimes: OpenDay[] } & Settling) {
  const { spaceKey, tripId, planHref } = settling;
  const { line, pressing, notes, fine } = block;
  const clear = pressing.length === 0;
  // A row that left at once would bring the next one up under the finger,
  // and a second quick tap would settle that one too.
  const [settled, setSettled] = useState<Settled[]>([]);
  const isSettled = (key: string) =>
    settled.some(({ finding }) => finding.key === key);
  const rows = pressing.filter(({ key }) => !isSettled(key));
  for (const { finding, at } of settled.toSorted((a, b) => a.at - b.at)) {
    rows.splice(at, 0, finding);
  }
  const saidFine = fine.filter(({ key }) => !isSettled(key));

  const icon = (
    <span
      className={`grid size-10 shrink-0 place-items-center rounded-full ${clear ? "bg-brand-soft text-brand" : "bg-secondary"}`}
    >
      {clear ? (
        <Check className="size-5" aria-hidden />
      ) : (
        <ListChecks className="size-5" aria-hidden />
      )}
    </span>
  );
  const free = openTimes.length > 0 && (
    <span className="block text-sm font-normal text-muted-foreground">
      {openTimes.length === 1
        ? `Free time on ${formatShortDay(openTimes[0].day)}`
        : `Free time on ${openTimes.length} days`}
    </span>
  );

  // Nothing to open: the line stands on its own.
  if (rows.length === 0 && !free && notes.length === 0 && fine.length === 0) {
    return (
      <p className="card flex min-h-16 items-center gap-3 px-4 py-3 font-semibold">
        {icon}
        {line}
      </p>
    );
  }

  return (
    <details
      className="card group overflow-hidden"
      onToggle={(event) => {
        if (!event.currentTarget.open) setSettled([]);
      }}
    >
      <summary className={`${SUMMARY} min-h-16 px-4 py-3`}>
        {icon}
        <span className="min-w-0 flex-1 text-balance font-semibold">
          {line}
          {free}
        </span>
        <ChevronDown
          className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180 motion-reduce:transition-none"
          aria-hidden
        />
      </summary>
      {rows.length > 0 && (
        <ul className="divide-y divide-border border-t border-border">
          {rows.map((finding, at) => (
            <ToSettle
              key={finding.key}
              finding={finding}
              settled={settled.find((one) => one.finding.key === finding.key)}
              onSettled={(words, undo) =>
                setSettled((before) => [
                  ...before,
                  { finding, at, words, undo },
                ])
              }
              onUndone={() =>
                setSettled((before) =>
                  before.filter((one) => one.finding.key !== finding.key),
                )
              }
              {...settling}
            />
          ))}
        </ul>
      )}
      {openTimes.length > 0 && (
        <section className="border-t border-border pb-1">
          <h3 className={HEADING}>Free time</h3>
          <ul>
            {openTimes.map(({ day, words }) => (
              <li key={day}>
                <Link
                  href={`${planHref}?day=${day}`}
                  className={`${LINE} py-1.5 text-sm`}
                >
                  <CalendarClock
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                  <span className="min-w-0 flex-1 text-pretty">
                    <span className="font-medium">{formatShortDay(day)}</span>{" "}
                    {words}
                  </span>
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {notes.length > 0 && (
        <section className="border-t border-border pb-1">
          <h3 className={HEADING}>Good to know, and fine to leave</h3>
          <ul>
            {notes.map((finding) => (
              <li key={finding.key}>
                <Link
                  href={findingHref(planHref, finding)}
                  className={`${LINE} py-1.5 text-sm text-muted-foreground`}
                >
                  <span className="min-w-0 flex-1 text-pretty">
                    {finding.text}
                  </span>
                  <ChevronRight className="size-4 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {saidFine.length > 0 && (
        <section className="border-t border-border pb-1">
          <h3 className={HEADING}>You said these are fine</h3>
          <ul>
            {saidFine.map((finding) => (
              <SaidFine
                key={finding.key}
                finding={finding}
                spaceKey={spaceKey}
                tripId={tripId}
              />
            ))}
          </ul>
        </section>
      )}
    </details>
  );
}

/** The keys to remember when somebody says a row is fine. */
const keysOf = ({ key, covers }: TripFinding) => covers ?? [key];

/**
 * What a row is about in bold, and what is up with it below: a list of them
 * can be looked down, where one sentence after another has to be read.
 */
function Says({ finding }: { finding: TripFinding }) {
  const { title, short, day, detail } = finding;
  const about = [title && short, detail].filter(Boolean).join(". ");
  return (
    <span className="min-w-0 flex-1 text-pretty">
      <span className="as-typed block leading-5 font-semibold">
        {title ?? short}
      </span>
      <span className="block text-sm text-muted-foreground">
        {day && !detail && `${formatShortDay(day)}${about ? ": " : ""}`}
        {about}
      </span>
    </span>
  );
}

/** One thing to look at: what it is, what would settle it, and "It's fine". */
function ToSettle({
  finding,
  settled,
  onSettled,
  onUndone,
  spaceKey,
  tripId,
  planHref,
  onAdd,
  tripMode,
}: {
  finding: TripFinding;
  /** Set once it is settled, for as long as the list stays open. */
  settled?: Settled;
  onSettled: (words: string, undo: Settled["undo"]) => void;
  onUndone: () => void;
} & Settling) {
  const [pending, startTransition] = useTransition();
  const { fix } = finding;
  const undoing = useRef<HTMLButtonElement>(null);
  const row = useRef<HTMLLIElement>(null);
  const [height, setHeight] = useState<number>();

  // It stays as tall as it was, so a second tap in the same spot doesn't
  // land on the line below.
  const settleWith: typeof onSettled = (words, undo) => {
    setHeight(row.current?.offsetHeight);
    onSettled(words, undo);
  };

  // The button that was tapped makes way for Undo, and so does the focus.
  const isSettled = settled !== undefined;
  useEffect(() => {
    if (isSettled) undoing.current?.focus({ preventScroll: true });
  }, [isSettled]);

  const settle = (change: Extract<TripFix, { do: "times" }>) =>
    startTransition(async () => {
      const { planId, from, to } = change;
      let moved = false;
      const worked = await saved(async () => {
        moved = await setPlanTimes(spaceKey, planId, from, to);
      });
      if (!worked) return;
      if (!moved) {
        toast("That plan has changed since. Here is how it is now.");
        return;
      }
      settleWith(change.done, () =>
        saved(() => setPlanTimes(spaceKey, planId, to, from)),
      );
    });

  const got = ({ planId, done }: Extract<TripFix, { do: "ready" }>) =>
    startTransition(async () => {
      const inHand = (is: boolean) =>
        saved(() => setEntryReady(spaceKey, planId, is));
      if (await inHand(true)) settleWith(done, () => inHand(false));
    });

  const quiet = () =>
    startTransition(async () => {
      const said = (is: boolean) =>
        saved(() => setCheckQuiet(spaceKey, tripId, keysOf(finding), is));
      if (await said(true)) settleWith("Fine as it is", () => said(false));
    });

  if (settled) {
    return (
      <li
        style={{ minHeight: height }}
        className={`flex min-h-24 items-center gap-3 py-2 pr-2 pl-4 ${pending ? "opacity-60" : ""}`}
      >
        <Check className="size-5 shrink-0 text-brand" aria-hidden />
        <span className="min-w-0 flex-1 text-pretty">
          <span className="as-typed block text-sm text-muted-foreground">
            {finding.title ?? finding.short}
          </span>
          <span className="as-typed block font-semibold">{settled.words}</span>
        </span>
        <button
          ref={undoing}
          type="button"
          disabled={pending}
          aria-label={`Undo: ${settled.words}`}
          onClick={() =>
            startTransition(async () => {
              if (await settled.undo()) onUndone();
            })
          }
          className={`${BUTTON} shrink-0 hover:bg-accent`}
        >
          Undo
        </button>
      </li>
    );
  }

  return (
    <li ref={row} className={pending ? "opacity-60" : undefined}>
      <Link
        href={findingHref(planHref, finding)}
        className={`${LINE} pt-3 pb-1`}
      >
        <Says finding={finding} />
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </Link>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 pb-3">
        {(fix?.do === "times" || fix?.do === "ready") && (
          <button
            type="button"
            disabled={pending}
            aria-label={`${fix.words}: ${finding.text}`}
            onClick={() => (fix.do === "times" ? settle(fix) : got(fix))}
            className={FIX}
          >
            {fix.words}
          </button>
        )}
        {fix?.do === "add" && (
          <Sheet title={fix.words} trigger={fix.words} triggerClassName={FIX}>
            <ActivityForm
              action={onAdd}
              day={fix.day}
              start={{ category: fix.category }}
              tripMode={tripMode}
            />
          </Sheet>
        )}
        <button
          type="button"
          disabled={pending}
          onClick={quiet}
          aria-label={`It’s fine: ${finding.text}`}
          className={`${BUTTON} text-muted-foreground hover:bg-accent ${!fix || fix.do === "open" ? "-ml-4" : ""}`}
        >
          It’s fine
        </button>
      </div>
    </li>
  );
}

/** Something they said is fine, with the way back. */
function SaidFine({
  finding,
  spaceKey,
  tripId,
}: {
  finding: TripFinding;
  spaceKey: string;
  tripId: string;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <li className="flex min-h-11 items-center gap-2 py-1.5 pr-1 pl-4 text-sm text-muted-foreground">
      <span className="min-w-0 flex-1 text-pretty">{finding.text}</span>
      <button
        type="button"
        disabled={pending}
        onClick={() =>
          startTransition(async () => {
            await saved(() =>
              setCheckQuiet(spaceKey, tripId, keysOf(finding), false),
            );
          })
        }
        aria-label={`Look again: ${finding.text}`}
        className={`${BUTTON} shrink-0 px-3 hover:bg-accent`}
      >
        Look again
      </button>
    </li>
  );
}
