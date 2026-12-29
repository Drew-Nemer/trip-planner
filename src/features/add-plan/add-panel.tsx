"use client";

import dynamic from "next/dynamic";
import Image from "next/image";
import {
  type ReactNode,
  startTransition,
  useContext,
  useEffect,
  useEffectEvent,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import { keepTyped, readTyped } from "@/components/kept-typing";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { useGoOn } from "@/components/use-kept";
import { hasClosed, useModal } from "@/components/use-modal";
import { useNow } from "@/components/use-now";
import { addReadPlans } from "@/features/confirmations/actions";
import { mapLinkIn } from "@/features/places/map-link";
import type { Stamp } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { takeBack } from "./actions";
import styles from "./add-panel.module.css";
import {
  ADDS,
  type Adds,
  type Asked,
  HostContext,
  useStartAdding,
} from "./adding";
import { type Lines, linesOf, packLines, unpackLines } from "./kept-lines";
import type { Dressable } from "./other-chips";
import { type Pasted, readPasted } from "./pasted";
import lookPicture from "./pictures/add-look.webp";
import planPicture from "./pictures/add-plan.webp";
import todoPicture from "./pictures/add-to-do.webp";
import packPicture from "./pictures/add-to-pack.webp";
import { useAboveKeyboard } from "./use-keyboard";
import { useLookWay } from "./use-look-way";
import { type PackingTo, usePackWay } from "./use-pack-way";
import { usePlanWay } from "./use-plan-way";
import { useTodoWay } from "./use-todo-way";
import type { Saved, Way } from "./way";

/** The tickets are only fetched once a journey of several is pasted. */
const SeveralBookings = dynamic(() =>
  import("./several-bookings").then((module) => module.SeveralBookings),
);

const PICTURES: Record<Adds, { name: string; picture: typeof planPicture }> = {
  plan: { name: "Plan", picture: planPicture },
  look: { name: "Look", picture: lookPicture },
  pack: { name: "To pack", picture: packPicture },
  todo: { name: "To-do", picture: todoPicture },
};
/** How long something can be taken back. */
const UNDO_MS = 10_000;
/** From this many letters on, the line needs a smaller size to show them. */
const LONG_LINE = 18;
/** More than this in one paste is a booking or a list, not a name. */
const LONG_PASTE = 60;
const NOT_A_BOOKING =
  "Nothing in that looks like a booking. Paste the whole email, or type it in a few words.";

/** Everything about the trip that the panel offers to choose from. */
export type AddingTo = PackingTo & {
  spaceKey: string;
  tripId: string;
  days: string[];
  plans: Dressable[];
  /** The plans with an address, and where they sleep. */
  placed: Activity[];
  home: string | null;
  nowOnServer: Stamp | null;
  /** Another way to bring bookings in, where it is set up. */
  mail: ReactNode;
};

type Done = Saved & { adds: Adds; typed: string; bringBack: () => void };

/**
 * The one panel behind every plus: a line to type or paste in, what was
 * understood as buttons under it, and what it is that is being added. What
 * was typed stays when it is closed, and it stays open for the next one.
 */
export function AddPanel(to: AddingTo) {
  const { spaceKey, tripId, days } = to;
  const { asked, close, show } = useContext(HostContext);
  const today = useNow(to.nowOnServer)?.today ?? days[0];

  const [adds, setAdds] = useState<Adds>("plan");
  const [text, setText] = useState("");
  /**
   * What was typed for the other three, for when their page is back. Null
   * until it first opens, when it takes up what this phone kept.
   */
  const [left, setLeft] = useState<Lines | null>(null);
  const [near, setNear] = useState(days[0]);
  const [note, setNote] = useState<string | null>(null);
  const [several, setSeveral] = useState<Pasted | null>(null);
  const [holdToPaste, setHoldToPaste] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [isSaving, startSaving] = useTransition();
  const line = useRef<HTMLTextAreaElement>(null);

  const around = useMemo(
    () => ({ days, near, today: days.includes(today) ? today : null }),
    [days, near, today],
  );
  const plan = usePlanWay({ ...to, text, around, onName: setText });
  const pack = usePackWay({
    ...to,
    text,
    onSuggested: (words) => add(words),
    onText: setText,
    onSay: (what) =>
      setDone({ ...what, adds: "pack", typed: "", bringBack: () => {} }),
  });
  const ways: Record<Adds, Way> = {
    plan,
    look: useLookWay({ ...to, text, near, who: asked?.who ?? null }),
    pack,
    todo: useTodoWay({ spaceKey, tripId, text, days, today }),
  };
  const way = ways[adds];
  const canAdd = way.needsNoWords || text.trim() !== "";

  // Set up afresh each time it is opened, before it is drawn.
  const [opened, setOpened] = useState<Asked | null>(null);
  if (asked !== opened) {
    setOpened(asked);
    if (asked) {
      const kept = left
        ? { ...left, [adds]: text }
        : unpackLines(readTyped(linesOf(tripId))).lines;
      const words = kept[asked.adds] ?? "";
      const on = [asked.near, today].find((day) => day && days.includes(day));
      setLeft({ ...kept, [asked.adds]: "" });
      setText(words);
      setAdds(asked.adds);
      setNear(on ?? days[0]);
      setNote(null);
      setHoldToPaste(false);
      plan.open(asked, words === "");
      pack.open(asked);
    }
  }

  const isOpen = asked !== null;
  useEffect(() => {
    if (!left) return;
    keepTyped(linesOf(tripId), packLines(adds, { ...left, [adds]: text }), {
      told: !isOpen,
    });
  }, [tripId, left, adds, text, isOpen]);
  const startAdding = useStartAdding();
  useGoOn(linesOf(tripId), (_, kept) => {
    const { adds } = unpackLines(kept);
    return () => startAdding({ adds });
  });

  const dialog = useModal(isOpen);
  useAboveKeyboard(dialog, isOpen);
  // In the same moment as the tap, or a phone won't bring its keyboard up.
  const isPlacing = plan.where !== null;
  useEffect(() => {
    if (isOpen && !isPlacing) line.current?.focus();
  }, [isOpen, isPlacing]);
  // Here as well: a phone only lets a page paste in answer to a tap.
  const pasteAsked = useEffectEvent(pasteFromClipboard);
  const pastes = asked?.paste ?? false;
  useEffect(() => {
    if (pastes) void pasteAsked();
  }, [pastes]);

  const { day, at, until, name, detail, picture } = plan.shown ?? {};
  const shown = useMemo(
    () =>
      isOpen && adds === "plan" && !several && day && name && picture
        ? {
            day,
            at: at ?? null,
            until: until ?? null,
            name,
            detail: detail ?? "",
            picture,
          }
        : null,
    [isOpen, adds, several, day, at, until, name, detail, picture],
  );
  useEffect(() => {
    // The days behind can follow a letter later than the line.
    startTransition(() => show(shown));
  }, [shown, show]);

  function add(words?: string) {
    if (words === undefined && !canAdd) return line.current?.focus();
    const typed = words ?? text;
    if (words !== undefined) setText(words);
    setSending({ typed });
  }

  // A suggestion adds a line that isn't typed, so saving waits for the draw
  // that has it.
  const [sending, setSending] = useState<{ typed: string } | null>(null);
  useEffect(() => {
    if (!sending || text !== sending.typed) return;
    setSending(null);
    send();
  });

  function send() {
    const typed = text;
    const saving = way.save;
    const bringBack = way.clear();
    // The next one is most likely for the same day.
    if (plan.shown && days.includes(plan.shown.day)) setNear(plan.shown.day);
    setText("");
    setNote(null);
    startSaving(async () => {
      const made: { did: Saved | null } = { did: null };
      const worked = await saved(async () => {
        made.did = await saving();
      });
      if (!worked) {
        // The words come back, unless the next one is being typed.
        if (line.current?.value) return;
        setText(typed);
        bringBack();
      } else if (made.did) {
        setDone({ ...made.did, adds, typed, bringBack });
      } else {
        // It went on to a look, which may be on this very page.
        dialog.current?.close();
      }
    });
    if (!way.needsNoWords) line.current?.focus();
  }

  function undo({ undo: back, ...it }: Done, isPanelOpen: boolean) {
    setDone(null);
    // Undo itself goes away, and the words come back to be changed.
    if (isPanelOpen) line.current?.focus();
    startSaving(async () => {
      if (!back) return;
      if (!(await saved(back))) return setDone({ undo: back, ...it });
      if (!isPanelOpen || line.current?.value) return;
      setAdds(it.adds);
      setText(it.typed);
      it.bringBack();
    });
  }

  async function paste(raw: string) {
    const read = await readPasted(raw, days);
    if (read.several) {
      setAdds("plan");
      return setSeveral(read);
    }
    if (read.booking) {
      setAdds("plan");
      setText(plan.fill(read.booking));
      setNote(read.note);
    } else if (mapLinkIn(raw)) {
      setAdds("plan");
      return plan.askWhere(raw.trim().replace(/\s*\n\s*/g, ", "));
    } else if (adds !== "plan" || raw.trim().length <= LONG_PASTE) {
      // A list from her notes: every line is one more thing.
      setText(raw.trim().replace(/\s*\n+\s*/g, ", "));
    } else {
      setNote(NOT_A_BOOKING);
    }
    line.current?.focus();
  }

  async function pasteFromClipboard() {
    try {
      const raw = await navigator.clipboard.readText();
      if (raw.trim()) return await paste(raw);
    } catch {
      // Not allowed, or not asked for: she can still paste by hand.
    }
    setHoldToPaste(true);
    line.current?.focus();
  }

  return (
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
    <dialog
      ref={dialog}
      aria-label="Add"
      className={styles.panel}
      data-beside-list
      onClose={(event) => {
        if (!hasClosed(event)) return;
        close();
        if (done?.undo) {
          toast(done.words, {
            action: { label: "Undo", onClick: () => undo(done, false) },
            duration: UNDO_MS,
          });
        }
        setDone(null);
      }}
      onClick={(event) => {
        // A click on the dialog itself is a click beside the card.
        if (event.target === dialog.current) dialog.current?.close();
      }}
    >
      <div className={styles.card}>
        {several?.several && adds === "plan" ? (
          <SeveralBookings
            bookings={several.several}
            note={several.note}
            days={days}
            onAdd={async (plans) => {
              const { added } = await addReadPlans(spaceKey, tripId, plans);
              setDone({
                words:
                  added.length === 0
                    ? "Those were on your plan already"
                    : `${added.length} ${added.length === 1 ? "plan is" : "plans are"} on your trip`,
                undo: added.length
                  ? () =>
                      takeBack(spaceKey, tripId, { did: "added", ids: added })
                  : undefined,
                adds: "plan",
                typed: "",
                bringBack: () => {},
              });
            }}
            onLeave={() => setSeveral(null)}
          />
        ) : adds === "plan" && plan.where ? (
          plan.where
        ) : (
          <>
            <form
              className={styles.line}
              onSubmit={(event) => {
                event.preventDefault();
                add();
              }}
            >
              {way.picture}
              {/* Grows with what is typed: the same words behind it, unseen,
                  give it its height. */}
              <div
                data-words={text}
                className={`as-typed ${styles.words} ${text.length >= LONG_LINE ? styles.long : ""}`}
              >
                <textarea
                  ref={line}
                  rows={1}
                  value={text}
                  aria-label={way.label}
                  placeholder={
                    holdToPaste ? "Hold here and paste" : way.example
                  }
                  autoComplete="off"
                  enterKeyHint="done"
                  maxLength={2000}
                  onKeyDown={(event) => {
                    // The Enter that ends a word in Japanese is not a Done.
                    if (event.key !== "Enter" || event.nativeEvent.isComposing)
                      return;
                    event.preventDefault();
                    if (!event.repeat) add();
                  }}
                  onChange={(event) => {
                    // It is one line still, only a long one.
                    const value = event.target.value
                      .replace(/\s*\n\s*$/, "")
                      .replace(/\s*\n\s*/g, ", ");
                    setText(value);
                    if (value === "") plan.forget();
                    setNote(null);
                  }}
                  onPaste={(event) => {
                    const raw = event.clipboardData.getData("text");
                    const isShort =
                      raw.trim().length <= LONG_PASTE && !/\n./.test(raw);
                    if (isShort && !mapLinkIn(raw)) return;
                    event.preventDefault();
                    void paste(raw);
                  }}
                />
              </div>
              {canAdd ? (
                <button
                  type="submit"
                  className={styles.add}
                  // Nothing is left in the line to stop a second tap here.
                  disabled={way.needsNoWords && isSaving}
                >
                  {way.button}
                </button>
              ) : (
                adds === "plan" && (
                  <button
                    type="button"
                    className={styles.paste}
                    onClick={() => void pasteFromClipboard()}
                  >
                    Paste
                  </button>
                )
              )}
            </form>
            <div className="flex flex-wrap gap-1.5">{way.chips}</div>
            {note && (
              <p aria-live="polite" className="as-typed px-1 text-sm text-clay">
                {note}
              </p>
            )}
            {way.below}
            <fieldset className={styles.adds}>
              <legend className="sr-only">What to add</legend>
              {ADDS.map((one) => (
                <button
                  key={one}
                  type="button"
                  aria-pressed={one === adds}
                  className="press"
                  onClick={() => {
                    setAdds(one);
                    setNote(null);
                    line.current?.focus();
                  }}
                >
                  <Image src={PICTURES[one].picture} alt="" unoptimized />
                  {PICTURES[one].name}
                </button>
              ))}
            </fieldset>
            {adds === "plan" && !text && to.mail}
          </>
        )}
        <button
          type="button"
          className="sr-only focus-visible:not-sr-only focus-visible:self-end focus-visible:px-3 focus-visible:py-2 focus-visible:font-semibold"
          onClick={() => dialog.current?.close()}
        >
          Close
        </button>
      </div>
      <div aria-live="polite" className={styles.done}>
        {done && (
          <JustAdded
            // Counts its ten seconds again for each one.
            key={`${done.adds} ${done.typed} ${done.words}`}
            done={done}
            onUndo={() => undo(done, true)}
            onOver={() => setDone(null)}
          />
        )}
      </div>
    </dialog>
  );
}

/** "Dinner is on Friday at 7:00 PM", with ten seconds to take it back. */
function JustAdded({
  done,
  onUndo,
  onOver,
}: {
  done: Saved;
  onUndo: () => void;
  onOver: () => void;
}) {
  const [isHeld, setHeld] = useState(false);
  const over = useRef(onOver);
  useEffect(() => {
    over.current = onOver;
  });
  useEffect(() => {
    if (isHeld) return;
    const timer = setTimeout(() => over.current(), UNDO_MS);
    return () => clearTimeout(timer);
  }, [isHeld]);
  return (
    <p
      className="as-typed"
      onPointerEnter={() => setHeld(true)}
      onPointerLeave={() => setHeld(false)}
      onFocus={() => setHeld(true)}
      onBlur={() => setHeld(false)}
    >
      <span>{done.words}</span>
      {done.undo && (
        <button type="button" onClick={onUndo}>
          Undo
        </button>
      )}
    </p>
  );
}
