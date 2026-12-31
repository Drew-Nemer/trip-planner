"use client";

import { ImageUp } from "lucide-react";
import { unstable_rethrow } from "next/navigation";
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
import { settleTaps } from "@/components/double-tap";
import { keepTyped, readTyped } from "@/components/kept-typing";
import { toast } from "@/components/kit/toast-store";
import { late } from "@/components/late";
import { isSignalGone, withSignal } from "@/components/save-failed";
import { tookBack, undone } from "@/components/undone";
import { quoted, sayUnsure, useGoOn, useSending } from "@/components/use-kept";
import { useKeysFirst } from "@/components/use-keys-first";
import { useLasting } from "@/components/use-lasting";
import { hasClosed, isPulledDown, useModal } from "@/components/use-modal";
import { useNow } from "@/components/use-now";
import { countShown, hasSeen, markSeen } from "@/features/guide/seen";
import { areaUnder } from "@/features/navigation/area-under";
import { SettleList, type ToSettle } from "@/features/next-step/settle-list";
import { useSkipped } from "@/features/next-step/skipped";
import { pictureIn } from "@/features/photos/copied";
import { mapLinkIn } from "@/features/places/map-link";
import { withItsPlan } from "@/features/still-open/unbooked";
import { type Hearing, hear } from "@/features/telling/actions";
import {
  inFullFor,
  isAsking,
  isInOwnWords,
  isLetter,
  isTelling,
} from "@/features/telling/by-rules";
import type { Named } from "@/features/telling/called";
import type { Stamp } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { AddConfirmation } from "./add-confirmation";
import styles from "./add-panel.module.css";
import { saveBookings } from "./added-bookings";
import {
  type Adds,
  type Asked,
  type Asks,
  HostContext,
  useStartAdding,
} from "./adding";
import { AddsRow } from "./adds-row";
import { BackHeading } from "./back-heading";
import { ChangeOne } from "./change-one";
import { fromClipboard } from "./clipboard";
import { FirstQuestion } from "./first-question";
import { FirstRows, type ToPack } from "./first-rows";
import type { OnTrip } from "./in-trip";
import { type Lines, linesOf, packLines, unpackLines } from "./kept-lines";
import { CheckList, fetchList } from "./late-list";
import { NotHereYet } from "./not-here-yet";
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
import type { Dressable } from "./other-chips";
import { type Pasted, readPasted } from "./pasted";
import { goesOn, isSameWords } from "./same-words";
import { changeToSay } from "./say-change";
import { isHalfSaid } from "./shorten";
import type { StayToFill } from "./stay-to-fill";
import { useStillSaving } from "./still-saving";
import {
  isShortPaste,
  LONG_PASTE,
  MOST_LETTERS,
  TypedLine,
} from "./typed-line";
import { useAboveKeyboard } from "./use-keyboard";
import { useLookWay } from "./use-look-way";
import { type PackingTo, usePackWay } from "./use-pack-way";
import { usePicture } from "./use-picture";
import { usePlanWay } from "./use-plan-way";
import { useTodoWay } from "./use-todo-way";
import type { Saved, Way } from "./way";
import { WhichPlan } from "./which-plan";

/** The tickets are only fetched once a journey of several is pasted. */
const SeveralBookings = late(
  () => import("./several-bookings").then((module) => module.SeveralBookings),
  NotHereYet,
);

/** That the line also changes plans, as `guide/seen.ts` remembers it. */
const CAN_CHANGE = "change-in-words";
/** How long something can be taken back. */
const UNDO_MS = 10_000;
const NO_BOOKING_IN_PICTURE =
  "No booking was found in that picture. Try one that shows the day and the name, or type it in a few words.";
const PICTURE_NOT_READ =
  "That picture couldn’t be read here. Copy the words out of it, or type it in a few words.";
const NOT_READ_YET =
  "No signal, so this can’t be read as a booking yet. Paste it again once you’re connected.";
const FROM_PICTURE = "Read from your picture. Check the day, time and number.";
const NOTHING_HEARD = "None of that was clear. Try it in other words.";
const SAID_AGAIN = "That was just added.";

/** What brings back the four kinds while there are words in the line. */
const NOT_THAT: Record<Adds, string> = {
  plan: "Not a plan?",
  look: "Not an outfit?",
  pack: "Not to pack?",
  todo: "Not a to-do?",
};

/** What is on its way when it was tapped, not typed. */
const UNSAID: Record<Adds, string> = {
  plan: "your plan",
  look: "your outfit",
  pack: "your things",
  todo: "your to-do",
};

/** The four things are added from one line, however it was typed or said. */
const oneLine = (text: string) =>
  text.replace(/\s*\n\s*$/, "").replace(/\s*\n\s*/g, ", ");

/** Everything about the trip that the panel offers to choose from. */
export type AddingTo = PackingTo & {
  spaceKey: string;
  tripId: string;
  days: string[];
  plans: Dressable[];
  /** The plans with an address, and where they sleep. */
  placed: Activity[];
  /** The plans that have no booking yet, which one that is read may be for. */
  waiting: Activity[];
  /** Every plan that is to happen, in the order of its day. */
  planned: Activity[];
  toPack: ToPack;
  /** What is still to settle before they leave. */
  toSettle: ToSettle[];
  /** What there is already, for what a line leaves out. */
  onTrip: (OnTrip & Named)[];
  home: string | null;
  nowOnServer: Stamp | null;
  /** Another way to bring bookings in, where it is set up. */
  mail: ReactNode;
  /** Whether one booking can be looked for in her email. */
  canReadMail: boolean;
};

/** What the panel shows: its line, a list to pick from, or one plan by id. */
type Step = "line" | "which" | "settle" | { plan: string; from: List };
/** What a plan was picked from, and where Back leads. */
type List = "which" | "settle";

type Done = Saved & {
  adds: Adds;
  typed: string;
  /** What stayed in the line, which Undo may write over. */
  left?: string;
  bringBack: () => void;
};

/**
 * The one panel behind every plus: a line to type or paste in, what was
 * understood as buttons under it, and what it is that is being added. What
 * was typed stays when it is closed, and it stays open for the next one.
 */
export function AddPanel(to: AddingTo) {
  const { spaceKey, tripId, days } = to;
  const { asked, close, show, openPlan } = useContext(HostContext);
  const now = useNow(to.nowOnServer);
  const today = now?.today ?? days[0];
  const isNewTrip = to.plans.length + to.placed.length === 0;

  const [step, setStep] = useState<Step>("line");
  const [adds, setAdds] = useState<Adds>("plan");
  const [text, setText] = useState("");
  /**
   * What was typed for the other three, for when their page is back. Null
   * until it first opens, when it takes up what this phone kept.
   */
  const [left, setLeft] = useState<Lines | null>(null);
  const [near, setNear] = useState(days[0]);
  /** The question it was opened with, until something is sent. */
  const [asking, setAsking] = useState<Asks | null>(null);
  /** A change to say, the first few times she comes to add something. */
  const [sayChange, setSayChange] = useState<string | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [several, setSeveral] = useState<Pasted | null>(null);
  const [hearing, setHearing] = useState<Hearing | null>(null);
  const [holdToPaste, setHoldToPaste] = useState(false);
  /** The four kinds are shown again, with words in the line. */
  const [isSwitching, setSwitching] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  /** The booked stay that was just added, until its confirmation is too. */
  const [toFill, setToFill] = useState<StayToFill | null>(null);
  const [isSaving, startSaving] = useTransition();
  const still = useStillSaving(asked !== null);
  const [isListening, startListening] = useTransition();
  const isLongRead = useLasting(isListening, LONG_READ_MS);
  const line = useRef<HTMLTextAreaElement>(null);
  const seen = usePicture((words) => void readOff(words));

  const around = useMemo(() => ({ days, near, today }), [days, near, today]);
  // The line itself keeps every letter as it came in: changing it under a
  // phone that is taking dictation makes it stop, or say things twice.
  const typedLine = oneLine(text);
  /** Words that sound like several plans, and are one after all. */
  const [asOne, setAsOne] = useState<string | null>(null);
  /** More than one plan, or something to change or tick: a list comes first. */
  const isTellingMore = useMemo(
    () => adds !== "todo" && text !== asOne && isTelling(text, adds, around),
    [adds, text, asOne, around],
  );
  const plan = usePlanWay({
    ...to,
    text: typedLine,
    isTelling: isTellingMore,
    isAsOne: text === asOne,
    around,
    onName: setText,
  });
  const isTold = isTellingMore || (adds === "plan" && plan.isTold);
  const pack = usePackWay({
    ...to,
    text: typedLine,
    onSuggested: (words) => add(words),
    onText: setText,
    onSay: (what) =>
      tell({ ...what, adds: "pack", typed: "", bringBack: () => {} }),
  });
  const ways: Record<Adds, Way> = {
    plan,
    look: useLookWay({ ...to, text: typedLine, near, who: asked?.who ?? null }),
    pack,
    todo: useTodoWay({ spaceKey, tripId, text: typedLine, days, today }),
  };
  const way = ways[adds];
  const isAsked = useMemo(
    () => isTold && isAsking(text, around),
    [isTold, text, around],
  );
  /** The question that is answered, until the next thing is typed. */
  const answered =
    note && typeof note !== "string" && "asked" in note ? note.asked : null;
  const isTalk = isTold || answered !== null;
  /** Add was tapped, and her words leave something open. */
  const [isSettling, setSettling] = useState(false);
  const question =
    isSettling && adds === "plan" && !isAsked && !isListening
      ? plan.question
      : null;
  const canAdd = way.needsNoWords || text.trim() !== "";
  /** It asks what she wants, as long as nothing else does. */
  const asksWhat =
    asked?.asksWhat === true && adds === "plan" && asking === null;
  const skipped = useSkipped(tripId);
  // From the day they leave, the trip never shows what wasn't done.
  const toSettle =
    today < days[0]
      ? to.toSettle.filter(({ id }) => !skipped.includes(id))
      : [];
  let hint: string | null = null;
  if (answered !== null) hint = null;
  else if (asking) hint = `Like “${asking.example}”, in your own words.`;
  else if (isNewTrip) hint = "In your own words: what, which day, what time.";
  else if (sayChange && !done) hint = `Or change a plan: “${sayChange}”`;
  // It makes room for the next plan as soon as she starts on it.
  const isFilling = toFill !== null && adds === "plan" && text === "";
  /** Nothing is said yet, so what else she may have come for is offered. */
  const isOpening = asksWhat && text === "" && !isTalk && !isFilling;
  const picked =
    typeof step === "object"
      ? to.planned.find(({ id }) => id === step.plan)
      : undefined;
  // It was taken off the plan, here or by someone else.
  if (typeof step === "object" && !picked) setStep("line");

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
      setAsking(asked.asks ?? null);
      // Not where a time or a kind was tapped: that is to be a new plan.
      const isOpenEnded = !(
        asked.asks ||
        asked.gap ||
        asked.kind ||
        asked.asksWhat
      );
      setSayChange(
        isOpenEnded && !hasSeen(CAN_CHANGE)
          ? changeToSay(to.onTrip, days)
          : null,
      );
      setNote(null);
      setStep("line");
      // The trip may be another by now, and the words are still in the line.
      setHearing(null);
      setHoldToPaste(false);
      setSettling(false);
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
  useEffect(() => {
    if (isOpen && sayChange) countShown(CAN_CHANGE);
  }, [isOpen, sayChange]);
  const startAdding = useStartAdding();
  useGoOn(linesOf(tripId), (_, kept) => {
    // Open, the words are in plain sight.
    if (isOpen) return null;
    const { adds } = unpackLines(kept);
    return () => startAdding({ adds });
  });
  const sendLine = useSending(linesOf(tripId), (sent) => {
    const { adds: on, lines, day } = unpackLines({ text: sent });
    const words = lines[on] ?? "";
    const open = () => startAdding({ adds: on, day });
    const back = { says: words, open: isOpen ? undefined : open };
    if (left) {
      if (text.trim()) return null;
      setAdds(on);
      setText(words);
      if (day) setNear(day);
      return back;
    }
    // Not opened yet, so they join what it takes up when it is.
    const kept = unpackLines(readTyped(linesOf(tripId))).lines;
    if (kept[on]?.trim()) return null;
    keepTyped(linesOf(tripId), packLines(on, { ...kept, [on]: words }), {
      told: true,
    });
    return back;
  });

  const dialog = useModal(isOpen);
  useAboveKeyboard(dialog, isOpen);
  const keys = useKeysFirst();
  // In the same moment as the tap, or a phone won't bring its keyboard up.
  const isAtLine = plan.where === null && step === "line";
  useEffect(() => {
    if (isOpen && isAtLine) line.current?.focus();
  }, [isOpen, isAtLine]);
  // Here as well: a phone only lets a page paste in answer to a tap.
  const pasteAsked = useEffectEvent(pasteFromClipboard);
  const pastes = asked?.paste ?? false;
  useEffect(() => {
    if (pastes) void pasteAsked();
  }, [pastes]);

  const { day, at, until, name, detail, picture } = plan.shown ?? {};
  const shown = useMemo(
    () =>
      isOpen && adds === "plan" && !several && !isTold && day && name && picture
        ? {
            day,
            at: at ?? null,
            until: until ?? null,
            name,
            detail: detail ?? "",
            picture,
          }
        : null,
    [isOpen, adds, several, isTold, day, at, until, name, detail, picture],
  );
  useEffect(() => {
    // The days behind can follow a letter later than the line.
    startTransition(() => show(shown));
  }, [shown, show]);

  function goTo(next: Step) {
    // Another list is under the finger now, and so is the next tap.
    settleTaps();
    setNote(null);
    setStep(next);
  }
  const goBack = () => goTo(typeof step === "object" ? step.from : "line");

  /** What just left the line, until a key is pressed. */
  const sent = useRef<string | null>(null);

  function add(words?: string) {
    if (words === undefined && !canAdd) return line.current?.focus();
    // A second tap on Done is no answer.
    if (words === undefined && question) return;
    // The Done key ends a dictation as well, and "Go to" is no plan yet.
    if (words === undefined && adds === "plan" && isHalfSaid(typedLine)) {
      setNote({ hint: `“${typedLine.trim()}” what? Say or type the rest.` });
      return line.current?.focus();
    }
    const typed = words ?? text;
    if (words !== undefined) setText(words);
    setSending({ typed });
  }

  // A suggestion adds a line that isn't typed, so saving waits for the draw
  // that has it.
  const [sending, setSending] = useState<{
    typed: string;
    /** They went on after Next, so all of it is read once more. */
    isAgain?: boolean;
  } | null>(null);
  useEffect(() => {
    if (!sending || text !== sending.typed) return;
    setSending(null);
    send(sending.isAgain);
  });

  /** Holds what was told against the trip, and shows it to be looked over. */
  function listen(isAgain = false) {
    const words = adds === "todo" ? text : inFullFor(adds, text);
    // "No signal" was about the last try.
    setNote(null);
    startListening(async () => {
      try {
        // With the list to show it in, which a weak signal may lose as well.
        const [heard] = await withSignal(() =>
          Promise.all([
            hear(spaceKey, tripId, words, {
              // A day picked for one plan is nowhere in its words.
              near: (!isTellingMore && plan.day) || near,
              now: { today, minutes: now?.minutes ?? 0 },
              who: pack.who,
            }),
            fetchList(),
          ]),
        );
        const there = line.current?.value ?? text;
        if (!isSameWords(text, there)) {
          // More was said in the meantime, so Next is for all of it.
          return goesOn(text, there) && !isAgain
            ? setSending({ typed: there, isAgain: true })
            : setNote({ hint: SAID_MORE });
        }
        // The line stays in sight until the list is drawn.
        if (heard.heard.length > 0) {
          const isChange = ({ may }: (typeof heard.heard)[number]) =>
            may.some((step) => step.do === "change");
          if (heard.heard.some(isChange)) markSeen(CAN_CHANGE);
          return startTransition(() => setHearing(heard));
        }
        const said = whyNot(heard, typedLine, NOTHING_HEARD);
        setNote(said);
        if (typeof said === "string" || !("answer" in said)) return;
        // It leaves the line, or the next one is typed on the end of it.
        setText("");
        line.current?.focus();
      } catch (error) {
        unstable_rethrow(error);
        setNote(isSignalGone(error) ? NO_SIGNAL : NOT_READ);
      }
    });
  }

  function send(isAgain?: boolean) {
    if (adds === "plan" && !isAsked && plan.question) return setSettling(true);
    setSettling(false);
    if (isTold) return listen(isAgain);
    const typed = text;
    sent.current = typed;
    const saving = way.save;
    const bringBack = way.clear();
    // The next one is most likely for the same day.
    if (plan.shown && days.includes(plan.shown.day)) setNear(plan.shown.day);
    setText("");
    setNote(null);
    setAsking(null);
    const end = still.begin(quoted(typed, UNSAID[adds]));
    startSaving(async () => {
      const made: { did: Saved | null } = { did: null };
      const worked = await sendLine(
        packLines(adds, { [adds]: typed }, plan.shown?.day ?? near),
        async () => {
          made.did = await saving();
        },
        () => {
          // Not while the next one is being typed or looked over.
          if (line.current?.value !== "") return null;
          setAdds(adds);
          setText(typed);
          bringBack();
          return { says: typed, open: isShowing() ? undefined : goOn };
        },
      ).finally(end);
      if (!worked) return;
      if (made.did) {
        tell({ ...made.did, adds, typed, bringBack });
        setToFill((isShowing() && made.did.stay) || null);
      } else {
        // It went on to a look, which may be on this very page.
        dialog.current?.close();
      }
    });
    if (!way.needsNoWords) line.current?.focus();
  }

  const isShowing = () => dialog.current?.open === true;

  /** Says what was saved: here, or on the page if this was closed meanwhile. */
  function tell(did: Done) {
    if (isShowing()) return setDone(did);
    const { words, undo: back } = did;
    toast(words, {
      action: back && { label: "Undo", onClick: () => undone(back) },
      duration: UNDO_MS,
    });
  }

  /**
   * For what is saved in another way than from the line. `reopen` is for what
   * is still here to go on with. Without it the reason is all there is to
   * say, and `saved` says that.
   */
  function begin(what: string, reopen?: () => void) {
    const end = still.begin(what);
    return (worked: boolean) => {
      end();
      if (worked || !reopen || isShowing()) return;
      sayUnsure(what[0].toUpperCase() + what.slice(1), reopen, "try again");
    };
  }
  const goOn = () => startAdding({ adds });

  function undo({ undo: back, ...it }: Done) {
    setDone(null);
    setToFill(null);
    // Undo itself goes away, and the words come back to be changed.
    line.current?.focus();
    startSaving(async () => {
      if (!back) return;
      if (!(await tookBack(back))) return tell({ undo: back, ...it });
      const there = line.current?.value;
      if (there && there !== it.left) return;
      setAdds(it.adds);
      setText(it.typed);
      it.bringBack();
    });
  }

  /** Puts it in the line where she was typing: dictation comes in pieces. */
  function typeIn(raw: string) {
    const { value, selectionStart, selectionEnd } = line.current ?? {
      value: text,
      selectionStart: text.length,
      selectionEnd: text.length,
    };
    const before = value.slice(0, selectionStart);
    const gap = /\S$/.test(before) ? " " : "";
    setText(`${before}${gap}${raw.trim()}${value.slice(selectionEnd)}`);
    line.current?.focus();
  }

  /** Puts bookings where they are looked over. False when there are none. */
  function take(read: Pasted, hint?: string): boolean {
    if (!read.booking && !read.several) return false;
    setAdds("plan");
    if (read.several) {
      setNote(null);
      const several = { ...read, note: read.note ?? hint ?? null };
      startTransition(() => setSeveral(several));
    }
    if (read.booking) {
      setText(plan.fill(read.booking));
      setNote(read.note ?? (hint ? { hint } : null));
      line.current?.focus();
    }
    return true;
  }

  async function readOff(words: string | null) {
    if (words === null) return setNote(PICTURE_NOT_READ);
    if (!take(await readPasted(words, days), FROM_PICTURE)) {
      setNote(NO_BOOKING_IN_PICTURE);
    }
  }

  async function paste(raw: string) {
    const isDictated = isInOwnWords(raw) && isTelling(raw, "plan", around);
    if (isDictated) return typeIn(raw);
    // Null when there was no signal to fetch the reader with.
    const read = await readPasted(raw, days).catch(() => null);
    if (read && take(read)) return;
    if (mapLinkIn(raw)) {
      setAdds("plan");
      plan.askWhere(oneLine(raw.trim()));
    } else if (
      adds !== "plan" ||
      raw.trim().length <= LONG_PASTE ||
      (isTelling(raw, "plan", around) && !isLetter(raw))
    ) {
      // A list from her notes: every line is one more thing.
      typeIn(raw);
    } else if (!read) {
      typeIn(raw);
      setNote(NOT_READ_YET);
    } else {
      setNote(NOT_A_BOOKING);
      line.current?.focus();
    }
  }

  /** What is pasted while one plan is changed. False when it is no booking. */
  async function pasteOnPlan(raw: string) {
    const read = await readPasted(raw, days).catch(() => null);
    if (!read?.booking && !read?.several) return false;
    goTo("line");
    return take(read);
  }

  async function pasteFromClipboard() {
    try {
      const copied = await fromClipboard();
      if (copied instanceof Blob) return await seen.read(copied);
      if (copied?.trim()) return await paste(copied);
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
      onCancel={(event) => {
        // Escape, and Back on a phone that has one: one step at a time.
        if (event.target !== event.currentTarget || step === "line") return;
        if (isPulledDown(event)) return;
        event.preventDefault();
        goBack();
      }}
      onClose={(event) => {
        if (!hasClosed(event)) return;
        close();
        seen.drop();
        if (done?.undo) tell(done);
        setDone(null);
        setToFill(null);
      }}
      onPointerDownCapture={keys.look}
      onClick={(event) => {
        // A click on the dialog itself is a click beside the card.
        if (event.target !== dialog.current || keys.wereUp()) return;
        const area = areaUnder(event);
        dialog.current?.close();
        area?.click();
      }}
    >
      <div className={styles.card}>
        {several?.several && adds === "plan" ? (
          <SeveralBookings
            bookings={several.several.map((read) =>
              withItsPlan(to.waiting, read),
            )}
            note={several.note}
            days={days}
            onSending={(what) => begin(what, goOn)}
            onAdd={async (plans) => {
              tell({
                ...(await saveBookings(spaceKey, tripId, plans)),
                adds: "plan",
                typed: "",
                bringBack: () => {},
              });
            }}
            onLeave={() => setSeveral(null)}
          />
        ) : hearing ? (
          <CheckList
            hearing={hearing}
            around={around}
            people={to.people}
            bags={to.bags}
            spaceKey={spaceKey}
            tripId={tripId}
            placed={to.placed}
            home={to.home}
            onSending={() => begin(quoted(text), goOn)}
            onSaved={(did, left, last) => {
              if (last) {
                setNear(last.day);
                plan.goOnFrom(last);
              }
              tell({ ...did, adds, typed: text, left, bringBack: () => {} });
              setToFill((isShowing() && did.stay) || null);
              setHearing(null);
              setText(left);
            }}
            onAsOne={
              adds === "plan"
                ? () => {
                    setHearing(null);
                    setAsOne(text);
                    setSending({ typed: text });
                  }
                : undefined
            }
            onLeave={() => setHearing(null)}
          />
        ) : step === "which" ? (
          <WhichPlan
            plans={to.planned}
            days={days}
            today={today}
            onPick={(id) => goTo({ plan: id, from: "which" })}
            onBack={goBack}
          />
        ) : step === "settle" ? (
          <>
            <BackHeading takesFocus onBack={goBack}>
              Still to settle
            </BackHeading>
            <SettleList
              points={toSettle}
              className={styles.list}
              onAdd={({ start }) => startAdding({ ...start, asksWhat: true })}
              onOpen={(id) => {
                if (!openPlan(id)) return goTo({ plan: id, from: "settle" });
                dialog.current?.close();
              }}
            />
          </>
        ) : picked ? (
          <ChangeOne
            {...to}
            key={picked.id}
            plan={picked}
            around={around}
            now={{ today, minutes: now?.minutes ?? 0 }}
            who={pack.who}
            hasUndo={done !== null}
            onSending={begin}
            onDone={(did, bringBack) =>
              tell({ ...did, adds: "plan", typed: "", bringBack })
            }
            onBack={goBack}
            onPasted={pasteOnPlan}
            onLeave={() => dialog.current?.close()}
          />
        ) : adds === "plan" && plan.where ? (
          plan.where
        ) : (
          <>
            {adds === "plan" &&
              (asking || (asksWhat && !question)) &&
              !isFilling && (
                <h2 className="px-1 pt-1 text-xl/6 font-extrabold">
                  {asking?.title ?? "What do you want to do?"}
                </h2>
              )}
            <form
              className={styles.line}
              onSubmit={(event) => {
                event.preventDefault();
                add();
              }}
            >
              {!isTold && way.picture}
              <TypedLine
                ref={line}
                text={text}
                label={way.label}
                placeholder={
                  holdToPaste
                    ? "Hold here and paste"
                    : adds === "plan" && (asking || asksWhat)
                      ? "Type it or say it"
                      : way.example
                }
                onKey={() => {
                  sent.current = null;
                }}
                onDone={() => add()}
                onChange={(event) => {
                  const { value } = event.target;
                  if (
                    sent.current &&
                    value &&
                    isSameWords(sent.current, value)
                  ) {
                    // Nobody typed that: the microphone was still on.
                    setText("");
                    return setNote({ hint: SAID_AGAIN });
                  }
                  setText(value);
                  setSwitching(false);
                  setSettling(false);
                  if (value === "") plan.forget();
                  // Past this a phone goes on writing, and none of it lands.
                  const isFull = value.length >= MOST_LETTERS;
                  setNote(isFull ? { hint: IS_FULL } : null);
                  seen.drop();
                }}
                onPaste={(event) => {
                  sent.current = null;
                  const raw = event.clipboardData.getData("text");
                  const picture = pictureIn(event.clipboardData.files);
                  if (picture && !raw.trim()) {
                    event.preventDefault();
                    setNote(null);
                    return void seen.read(picture);
                  }
                  if (isShortPaste(raw) && !mapLinkIn(raw)) return;
                  event.preventDefault();
                  void paste(raw);
                }}
              />
              {question ? null : canAdd ? (
                <button
                  type="submit"
                  className={styles.add}
                  // Nothing is left in the line to stop a second tap here.
                  disabled={isTold ? isListening : way.needsNoWords && isSaving}
                >
                  {isAsked ? "Ask" : isTold ? "Next" : way.button}
                </button>
              ) : (
                adds === "plan" && (
                  <label className={styles.pick}>
                    <ImageUp aria-hidden />
                    <input
                      type="file"
                      accept="image/*"
                      aria-label="Read a screenshot of a booking"
                      className="sr-only"
                      onChange={(event) => {
                        const picture = pictureIn(event.target.files ?? []);
                        // So choosing the same one again counts as choosing.
                        event.target.value = "";
                        setNote(null);
                        if (picture) void seen.read(picture);
                      }}
                    />
                  </label>
                )
              )}
            </form>
            {isFilling && (
              <AddConfirmation
                key={toFill.id}
                {...{ spaceKey, tripId, days }}
                canReadMail={to.canReadMail}
                stay={toFill}
                onSending={begin}
                onDone={(did) => {
                  setToFill(null);
                  tell({
                    ...did,
                    adds: "plan",
                    typed: "",
                    bringBack: () => {},
                  });
                }}
                onLeave={() => setToFill(null)}
              />
            )}
            {adds === "plan" && !text && hint && !toFill && (
              <p className="as-typed px-1 text-sm font-semibold text-muted-foreground">
                {hint}
              </p>
            )}
            {question ? (
              <FirstQuestion
                question={question}
                days={days}
                near={near}
                isSeveral={isTold}
                onAnswer={(picks) => {
                  if (isTold && picks.day) setNear(picks.day);
                  plan.answer(picks);
                  setSending({ typed: text });
                }}
              />
            ) : isTalk ? (
              <p className="as-typed px-1 text-sm font-semibold text-muted-foreground">
                {isListening
                  ? readingWords(isLongRead)
                  : (answered ??
                    (isAsked
                      ? "Answered from what is on this trip."
                      : "You look it over before anything is saved."))}
              </p>
            ) : isOpening ? null : (
              <div className="flex flex-wrap gap-1.5">{way.chips}</div>
            )}
            {seen.isReading && (
              <p
                aria-live="polite"
                className="px-1 text-sm font-semibold text-muted-foreground"
              >
                Reading the picture…
              </p>
            )}
            {note && <NoteLine note={note} />}
            {note && typeof note !== "string" && "locked" in note && (
              <OpenOutfit
                href={routes.outfit(spaceKey, tripId, note.locked)}
                onLeave={() => dialog.current?.close()}
              />
            )}
            {!isTalk && !question && !isOpening && way.below}
            {isOpening && (
              <FirstRows
                spaceKey={spaceKey}
                tripId={tripId}
                today={today}
                toPack={to.toPack}
                canChange={to.planned.length > 0}
                toSettle={toSettle.length}
                onChange={() => goTo("which")}
                onSettle={() => goTo("settle")}
              />
            )}
            {/* It stands right on the keyboard, so it goes away while there
                are words: a slip there turned a plan into a to-do. */}
            {question || isFilling || isOpening ? null : text === "" ||
              isSwitching ? (
              <AddsRow
                legend="What to add"
                adds={adds}
                onPick={(one) => {
                  setAdds(one);
                  setNote(null);
                  setSwitching(false);
                  line.current?.focus();
                }}
              />
            ) : (
              <button
                type="button"
                onClick={() => {
                  setSwitching(true);
                  line.current?.focus();
                }}
                className="press min-h-11 cursor-pointer self-start rounded-2xl px-1 text-sm font-semibold text-muted-foreground"
              >
                {NOT_THAT[adds]}
              </button>
            )}
            {adds === "plan" &&
              !text &&
              !isTalk &&
              !isFilling &&
              // On a trip with plans it is with the bookings.
              !(isOpening && !isNewTrip) &&
              to.mail}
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
        {still.says && (
          <p className="as-typed">
            <span>{still.says}</span>
          </p>
        )}
        {done && (
          <JustAdded
            // Counts its ten seconds again for each one.
            key={`${done.adds} ${done.typed} ${done.words}`}
            done={done}
            onUndo={() => undo(done)}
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
