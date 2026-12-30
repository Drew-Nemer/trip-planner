"use client";

import Image from "next/image";
import { type ReactNode, useMemo, useState } from "react";
import { addReadPlans } from "@/features/confirmations/actions";
import type { ReadPlan } from "@/features/confirmations/read";
import { putBackPlans } from "@/features/itinerary/change-actions";
import { looseTimeStart, readByAMeal } from "@/features/itinerary/loose-time";
import { type KnownPlace, knownPlaces } from "@/features/places/known";
import { useSuggestedPlaces } from "@/features/places/use-suggested";
import { planObject } from "@/features/plan-panel/track";
import { asLine } from "@/features/telling/spoken";
import type { Activity } from "@/lib/database.types";
import { formatWeekday } from "@/lib/dates";
import { addPlan, takeBack } from "./actions";
import type { ShownDraft, Start } from "./adding";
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
  type When,
} from "./draft";
import { newPlanFrom } from "./new-plan";
import { PlaceLine } from "./place-line";
import {
  BookedChip,
  KindRow,
  PlaceChip,
  PlanChips,
  SuggestedPlaceChip,
} from "./plan-chips";
import type { Way } from "./way";
import { hasOnePlace, placeInName, placeName, stayNamed } from "./where";
import { addedWords, whenWords } from "./words";

export type PlanWay = Way & {
  /** How the plan looks in its day while it is typed. */
  shown: ShownDraft | null;
  /** While it asks where the plan is, which takes the place of the line. */
  where: ReactNode | null;
  /** Asks where it is with a link that was pasted. */
  askWhere: (link: string) => void;
  /** Opens on a day or a stretch of free time; see `Asked`. */
  open: (
    on: Pick<Start, "gap" | "day" | "kind" | "stayUntil">,
    isEmpty: boolean,
  ) => void;
  /** Takes a booking that was read, and returns its name for the line. */
  fill: (booking: ReadPlan) => string;
  /** The line was emptied, so what was picked for those words goes too. */
  forget: () => void;
};

/** Where a plan with no hour stands in its day, in minutes. */
function standsAt(when: When | null): number | null {
  if (when === null) return null;
  if ("at" in when) return when.at;
  if ("part" in when) return looseTimeStart(when.part);
  return readByAMeal(`Plan ${when.by.says}`)?.otherwise ?? null;
}

/** What it is called is not simply what stands in the line. */
const isRenamed = (typed: string, { title, note }: Draft) =>
  note !== null || !typed.toLowerCase().includes(title.toLowerCase());

/** Only what is still meant for the next plan: the day that was picked. */
const forNext = ({ day }: Picks): Picks => (day === undefined ? {} : { day });

export function usePlanWay({
  spaceKey,
  tripId,
  text,
  around,
  placed,
  home,
  onName,
}: {
  spaceKey: string;
  tripId: string;
  text: string;
  around: Around;
  /** The plans with a place that may be meant again. */
  placed: Activity[];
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
  const [isChoosing, setChoosing] = useState(false);
  /** What is typed as its place, and whether it is asking for it now. */
  const [placeText, setPlaceText] = useState("");
  const [isPlacing, setPlacing] = useState(false);
  const { days } = around;

  const read: Draft = booking
    ? bookedDraft(booking, text, picks)
    : readDraft(
        asLine(text),
        bare ? inBareNights(bare, picks) : { meant, ...picks },
        around,
        from,
      );
  const { day, when, length } = read;
  const hasWords = read.title !== "";
  const at = standsAt(when);
  const near = day ?? around.near;
  const isStay = read.category === "lodging";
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
  const draft: Draft = isTheirs ? { ...read, goesTo: "stay" } : read;
  const placeSays = placeName(draft, places);
  const placeIs = (draft.goesTo ? placeSays : draft.place?.says) ?? "";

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
    if (booking) {
      const { added, filled } = await addReadPlans(spaceKey, tripId, [
        bookingFrom(booking, draft),
      ]);
      // The hotel she had planned already now has its booking.
      if (filled.length > 0) {
        const [{ title, was }] = filled;
        return {
          words: `Filled in ${title}`,
          undo: () => putBackPlans(spaceKey, was),
        };
      }
      return added.length > 0
        ? {
            words: addedWords(draft),
            undo: () =>
              takeBack(spaceKey, tripId, { did: "added", ids: added }),
          }
        : { words: `${draft.title} was on your plan already` };
    }
    const added = await addPlan(spaceKey, tripId, newPlanFrom(draft));
    return {
      words: addedWords(draft),
      undo: () => takeBack(spaceKey, tripId, added),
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
    save,
    clear: () => {
      const before = { picks, from, meant, bare, booking };
      setPlaceText("");
      setPicks(forNext(picks));
      setFrom(null);
      setMeant(undefined);
      setBare(null);
      setBooking(null);
      setChoosing(false);
      return () => {
        setPicks(before.picks);
        setFrom(before.from);
        setMeant(before.meant);
        setBare(before.bare);
        setBooking(before.booking);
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
    open: ({ gap, day: on, kind, stayUntil: until = null }, isEmpty) => {
      setPlacing(false);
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
