"use client";

import Image from "next/image";
import { type ReactNode, useMemo, useState } from "react";
import { sendOnce } from "@/components/send-once";
import type { ReadPlan } from "@/features/confirmations/read";
import { type KnownPlace, knownPlaces } from "@/features/places/known";
import { useSuggestedPlaces } from "@/features/places/use-suggested";
import { planObject } from "@/features/plan-panel/track";
import { withItsPlan } from "@/features/still-open/unbooked";
import { leavesDayOpen } from "@/features/telling/by-rules";
import type { Named } from "@/features/telling/called";
import { asLine } from "@/features/telling/spoken";
import { thereAlready } from "@/features/telling/there-already";
import type { Activity } from "@/lib/database.types";
import { formatWeekday } from "@/lib/dates";
import { addPlan, takeBack } from "./actions";
import { saveBookings } from "./added-bookings";
import type { Asked, ShownDraft } from "./adding";
import { askFirst, type Before, type Question, standsAt } from "./ask-first";
import { bookedDraft, bookingFrom, picksFrom } from "./booking";
import type { Around } from "./day-in-line";
import {
  type BareNights,
  type Draft,
  draftName,
  type Gap,
  inBareNights,
  type Kind,
  lengthWords,
  type Picks,
  readDraft,
} from "./draft";
import { inTrip, type OnTrip } from "./in-trip";
import { ItsPlan } from "./its-plan";
import { newPlanFrom } from "./new-plan";
import { ofStay, onStay } from "./of-stay";
import { PlaceLine } from "./place-line";
import {
  BookedChip,
  KindRow,
  PlaceChip,
  PlanChips,
  SuggestedPlaceChip,
} from "./plan-chips";
import { saveOnStay } from "./save-on-stay";
import { stayToFill } from "./stay-to-fill";
import type { Way } from "./way";
import { hasOnePlace, placeInName, placeName, stayNamed } from "./where";
import { addedWords, whenWords } from "./words";

export type PlanWay = Way & {
  /** It is looked over in a list first, and what stands here isn't saved. */
  isTold: boolean;
  /** The day it is on, said, picked or in view. */
  day: string | null;
  /** How the plan looks in its day while it is typed. */
  shown: ShownDraft | null;
  /** While it asks where the plan is, which takes the place of the line. */
  where: ReactNode | null;
  /** What to ask before this is saved, one thing at a time. */
  question: Question | null;
  answer: (picks: Picks) => void;
  /** Several were saved from a list, and this was the last of them. */
  goOnFrom: (last: Before) => void;
  /** Asks where it is with a link that was pasted. */
  askWhere: (link: string) => void;
  /** Opens on a day or a stretch of free time; see `Asked`. */
  open: (
    on: Pick<Asked, "gap" | "day" | "isInView" | "kind" | "stayUntil" | "near">,
    isEmpty: boolean,
  ) => void;
  /** Takes a booking that was read, and returns its name for the line. */
  fill: (booking: ReadPlan) => string;
  /** The line was emptied, so what was picked for those words goes too. */
  forget: () => void;
};

/** What it is called is not simply what stands in the line. */
const isRenamed = (typed: string, { title, note }: Draft) =>
  note !== null || !typed.toLowerCase().includes(title.toLowerCase());

/**
 * Only what is still meant for the next plan: that it has no day. The day
 * itself goes on as the one in view, so "Saturday brunch" is on Saturday.
 */
const forNext = ({ day }: Picks): Picks => (day === null ? { day } : {});

export function usePlanWay({
  spaceKey,
  tripId,
  text,
  isTelling,
  isAsOne,
  around,
  placed,
  onTrip,
  waiting,
  home,
  onName,
}: {
  spaceKey: string;
  tripId: string;
  text: string;
  /** Several plans, which are looked over in a list. */
  isTelling: boolean;
  /** She said that it is one new plan, whatever it sounds like. */
  isAsOne: boolean;
  around: Around;
  /** The plans with a place that may be meant again. */
  placed: Activity[];
  onTrip: (OnTrip & Named)[];
  /** The plans that have no booking yet. */
  waiting: Activity[];
  home: string | null;
  /** A place was picked before anything had a name. */
  onName: (name: string) => void;
}): PlanWay {
  const [picks, setPicks] = useState<Picks>({});
  const [from, setFrom] = useState<Gap | null>(null);
  /** What was asked for, such as a way to get there. */
  const [meant, setMeant] = useState<Kind>();
  /** The nights without a bed it was started from. */
  const [bare, setBare] = useState<BareNights | null>(null);
  const [booking, setBooking] = useState<ReadPlan | null>(null);
  /** She said the booking is for the plan it may be for. */
  const [isIt, setIsIt] = useState(false);
  const [isChoosing, setChoosing] = useState(false);
  /** What is typed as its place, and whether it is asking for it now. */
  const [placeText, setPlaceText] = useState("");
  const [isPlacing, setPlacing] = useState(false);
  /** Whether the day in view was tapped, or told for the plan before. */
  const [isDaySure, setDaySure] = useState(false);
  /** The plan that was added last, until the trip is another. */
  const [before, setBefore] = useState<Before | null>(null);
  const { days } = around;

  const readIn = (line: string) =>
    readDraft(
      line,
      bare ? inBareNights(bare, picks) : { meant, ...picks },
      around,
      from,
    );
  const line = asLine(text);
  const alone = readIn(line);
  const read: Draft = booking
    ? bookedDraft(booking, text, picks)
    : readIn(inTrip(line, alone, onTrip, days));
  /** The stay it checks in or out of, which is on the trip already. */
  const about = booking ? null : ofStay(read, placed);
  const { day, when, length } = about ? onStay(read, about) : read;
  const hasWords = read.title !== "";
  const at = standsAt(when);
  const near = day ?? around.near;
  const isStay = read.category === "lodging";
  const isTimeOpen = picks.when === undefined;
  const isToldOpen = useMemo(
    () => isTelling && !isDaySure && leavesDayOpen(text, around),
    [isTelling, isDaySure, text, around],
  );
  /** "Breakfast is at 9 on Sunday", with a breakfast there already. */
  const isOfOne = (() => {
    // Whatever else was picked was picked for a new one.
    const isNew = Object.keys(picks).some((key) => key !== "day");
    if (isTelling || isAsOne || isNew || !read.title || !day) return false;
    if (booking || about || from || bare || meant) return false;
    const { plans, isStated } = thereAlready(read, text, onTrip, around);
    return plans.length > 0 && (isStated || !read.isDayOpen || isDaySure);
  })();
  const isTold = isTelling || isOfOne;
  const toAsk = (): Question | null => {
    if (booking) return null;
    if (isTold) return isToldOpen ? { asks: "day", days } : null;
    if (about) {
      return isTimeOpen && when === null
        ? { asks: "hour", side: about.side }
        : null;
    }
    const by = { days, before, isDaySure, isTimeOpen };
    return hasWords ? askFirst(read, by) : null;
  };
  const places = useMemo(
    () =>
      knownPlaces(placed, near, home).filter(
        // A stay is itself where they stay.
        ({ kind }: KnownPlace) => !isStay || kind === "used",
      ),
    [placed, near, home, isStay],
  );
  // "Back to Pine Lodge", which is where they sleep that night.
  const isTheirs = picks.place === undefined && stayNamed(read, places);
  const draft: Draft = about
    ? onStay(read, about)
    : isTheirs
      ? { ...read, goesTo: "stay" }
      : read;
  const placeSays = placeName(draft, places);
  const placeIs = (draft.goesTo ? placeSays : draft.place?.says) ?? "";

  const found = booking && withItsPlan(waiting, bookingFrom(booking, draft));

  const isOpenPlace = !booking && hasWords && hasOnePlace(draft) && !placeSays;
  const { places: nearby, isLooking } = useSuggestedPlaces({
    spaceKey,
    tripId,
    plan: isOpenPlace
      ? { title: draft.title, category: draft.category, day: near, at }
      : null,
    plans: placed,
    isListed: isPlacing,
  });
  const openPlaces = () => {
    setPlaceText(placeText || placeIs);
    setChoosing(false);
    setPlacing(true);
  };

  const save = async () => {
    if (found) {
      const booked = { ...found, onto: isIt ? found.maybe?.id : undefined };
      return saveBookings(spaceKey, tripId, [booked], addedWords(draft));
    }
    if (about) return saveOnStay(spaceKey, about, draft);
    const plan = newPlanFrom(draft);
    // Named as it is among several, which it may be told with the next time.
    const added = await sendOnce(tripId, [{ do: "plan", plan }], ([as]) =>
      addPlan(spaceKey, tripId, plan, as),
    );
    return {
      words: addedWords(draft),
      undo: () => takeBack(spaceKey, tripId, added),
      stay: stayToFill(plan, added),
    };
  };

  const notes = [
    draft.outside && `${draft.outside} isn’t on this trip.`,
    booking && !booking.day && "No date found in it, so check the day.",
    day &&
      !days.includes(day) &&
      "That day is outside the trip, so it won’t show on the plan.",
    !booking &&
      draft.until &&
      draft.until > days[days.length - 1] &&
      "That is longer than the trip.",
  ].filter(Boolean);

  return {
    isTold,
    day,
    label: "A plan",
    example: bare
      ? "Harbor Hotel 3pm"
      : meant === "travel"
        ? "Train at 9am"
        : `${formatWeekday(near).slice(0, 3)} dinner 7pm`,
    button: "Add",
    picture: hasWords && (
      <button
        type="button"
        aria-label="Change the kind of plan"
        aria-expanded={isChoosing}
        onClick={() => setChoosing(!isChoosing)}
        className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-2xl hover:bg-accent"
      >
        <Image
          src={planObject({ ...draft, travel_mode: draft.travelMode })}
          alt=""
          unoptimized
          className="size-10 object-contain"
        />
      </button>
    ),
    chips: (
      <>
        <PlanChips
          draft={draft}
          days={days}
          isBooked={booking !== null}
          onPick={(next) => setPicks({ ...picks, ...next })}
        />
        {booking ? (
          <BookedChip />
        ) : (
          hasWords &&
          hasOnePlace(draft) &&
          (nearby.length > 0 || isLooking ? (
            <SuggestedPlaceChip
              place={nearby[0] ?? null}
              onTake={() =>
                setPicks((now) => ({ ...now, place: nearby[0].pick }))
              }
              onOpen={openPlaces}
            />
          ) : (
            <PlaceChip name={placeSays} onOpen={openPlaces} />
          ))
        )}
      </>
    ),
    below: (
      <>
        {hasWords && !booking && isRenamed(text, draft) && (
          <p className="as-typed px-1 text-sm leading-5 text-muted-foreground">
            <span className="block text-base font-bold text-foreground">
              {draft.title}
            </span>
            {draft.note}
          </p>
        )}
        {booking?.confirmation && (
          <p className="as-typed px-1 text-sm text-muted-foreground">
            Confirmation {booking.confirmation}
          </p>
        )}
        {found && <ItsPlan found={found} isIt={isIt} onSay={setIsIt} />}
        {notes.length > 0 && (
          <p aria-live="polite" className="as-typed px-1 text-sm text-clay">
            {notes.join(" ")}
          </p>
        )}
        {isChoosing && hasWords && (
          <KindRow
            kind={draft.kind}
            onPick={(kind) => {
              // Another kind has its own usual length.
              setPicks({ ...picks, kind });
              setChoosing(false);
            }}
          />
        )}
      </>
    ),
    question: toAsk(),
    goOnFrom: (last) => {
      setBefore(last);
      setDaySure(true);
    },
    answer: (next) => {
      if (next.day !== undefined) setDaySure(true);
      if (!isTold) setPicks((now) => ({ ...now, ...next }));
    },
    save,
    clear: () => {
      const was = {
        picks,
        from,
        meant,
        bare,
        booking,
        isIt,
        isDaySure,
        before,
      };
      if (day) {
        // A plan with no hour doesn't tell how far into the day she is.
        setBefore({ day, at: at ?? (before?.day === day ? before.at : null) });
        setDaySure(true);
      }
      setPlaceText("");
      setPicks(forNext(picks));
      setFrom(null);
      setMeant(undefined);
      setBare(null);
      setBooking(null);
      setChoosing(false);
      return () => {
        setPicks(was.picks);
        setFrom(was.from);
        setMeant(was.meant);
        setBare(was.bare);
        setBooking(was.booking);
        setIsIt(was.isIt);
        setDaySure(was.isDaySure);
        setBefore(was.before);
      };
    },
    shown:
      day && (hasWords || from)
        ? {
            day,
            at,
            until: when && "at" in when && length ? when.at + length : null,
            name: draftName(draft),
            detail: [whenWords(when), length && lengthWords(length)]
              .filter(Boolean)
              .join(", "),
            picture: planObject({ ...draft, travel_mode: draft.travelMode }),
          }
        : null,
    where: isPlacing ? (
      <PlaceLine
        spaceKey={spaceKey}
        tripId={tripId}
        day={near}
        name={hasWords ? draft.title : "it"}
        places={places}
        value={{
          location: draft.place?.choice.location ?? null,
          goes_to: draft.goesTo,
        }}
        says={placeIs}
        text={placeText}
        nearby={nearby}
        isLooking={isLooking}
        toFind={placeSays ? null : placeInName(draft)}
        onType={setPlaceText}
        onPick={(place) => {
          setPicks((now) => ({ ...now, place }));
          setPlaceText("");
          setPlacing(false);
          const name = place?.says.split(",")[0];
          if (!hasWords && name) onName(name);
        }}
        onBack={() => setPlacing(false)}
      />
    ) : null,
    askWhere: (link) => {
      setPlaceText(link);
      setPlacing(true);
    },
    open: (
      { gap, day: on, isInView, kind, stayUntil: until = null, near },
      isEmpty,
    ) => {
      setPlacing(false);
      // The day she told the last plan for is still the one she is at.
      setDaySure(
        Boolean(gap || (on && !isInView)) || (!!near && near === before?.day),
      );
      setFrom(gap ?? null);
      // Words typed before for something else are not a stay.
      const isMeant = isEmpty || bare !== null || draft.category === "lodging";
      setBare(until === null ? null : { until, isMeant });
      setMeant(kind);
      setChoosing(false);
      if (on === null) {
        setPicks({ ...(isEmpty ? {} : picks), day: null });
      } else if (isEmpty) {
        setPicks({});
      } else if (gap || on) {
        // Where she tapped now wins over what was picked for it before.
        const { day: _day, when: _when, ...rest } = picks;
        setPicks(rest);
      }
    },
    fill: (read) => {
      setBooking(read);
      setIsIt(false);
      setPicks(picksFrom(read, around.near));
      setChoosing(false);
      return read.title;
    },
    forget: () => {
      // What comes instead is for those nights.
      setBare(bare && { ...bare, isMeant: true });
      setPlaceText("");
      setPicks(forNext(picks));
      setBooking(null);
      setChoosing(false);
    },
  };
}
