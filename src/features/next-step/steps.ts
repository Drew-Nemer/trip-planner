/**
 * The order a trip is easiest to put together in: how they get there, where
 * they sleep, how they get home, and then what they do. It fits the trip, so a
 * day out has no bed and a trip through three towns has three. Only what is
 * still missing comes back. Nobody has to follow it.
 *
 * The line on the trip and the add panel both read this, so the same thing is
 * never asked twice. What was waved away is kept in `skipped.ts`.
 */
import type { Asks, Start } from "@/features/add-plan/adding";
import { stayWord } from "@/features/itinerary/days";
import { goesHome } from "@/features/itinerary/fits";
import { isReturn, isTimeIn, planKind } from "@/features/itinerary/kinds";
import { nightsWithoutAStay } from "@/features/itinerary/trip-problems";
import type { Activity, Trip } from "@/lib/database.types";
import {
  addDays,
  daysBetween,
  eachDay,
  formatMonthDay,
  formatWeekday,
} from "@/lib/dates";

export type StepKind = "there" | "stay" | "between" | "home" | "do";

export type NextStep = {
  /** Stays the same for as long as it is the same thing that is missing. */
  id: string;
  kind: StepKind;
  asks: Asks;
  /** Opens the add panel for it, with the question over the line. */
  start: Start & { day: string; asks: Asks };
};

/** One of the trip's places. The name is null where nobody gave one. */
export type StepPlace = { name: string | null; from: string; to: string };

type Facts = {
  trip: Pick<Trip, "start_date" | "end_date">;
  places: StepPlace[];
  plans: Activity[];
  /** Null on the server, which does not know their date. */
  today?: string | null;
};

/** From this many days on, a weekday comes twice. */
const A_WEEK = 7;

const CITY_RIDE = /\b(?:subway|metro|tram|underground|streetcar|light rail)\b/i;
const FROM_THERE = /\b(?:airport|station|terminal|depot)\b/i;
/** A ride within a place, unless it goes to where the big ones leave. */
const LOCAL = new Set(["Shuttle", "Ride", "Walk"]);

/** "Drive back to the lodge", which is not on its way home. */
const isBackToBed = ({ title }: Activity) =>
  /\bback to\b/i.test(title) && stayWord(title) !== null;

/** The way there or home, and not a ride to dinner or back to the hotel. */
export function isJourney(plan: Activity): boolean {
  if (plan.category !== "travel") return false;
  if (goesHome(plan)) return true;
  if (isReturn(plan) || isBackToBed(plan) || CITY_RIDE.test(plan.title)) {
    return false;
  }
  return !LOCAL.has(planKind(plan).label) || FROM_THERE.test(plan.title);
}

/** Something to do, and not the frame around it. */
const isSomethingToDo = (plan: Activity) =>
  plan.category !== "travel" &&
  plan.category !== "lodging" &&
  !isTimeIn(plan) &&
  !isReturn(plan);

/** "Train" for a train there, so that home is asked about in the same words. */
function rideWord(plan: Activity | undefined): string {
  const label = plan && planKind(plan).label;
  return label && ["Flight", "Bus", "Ferry", "Drive"].includes(label)
    ? label
    : "Train";
}

const short = (name: string) => name.split(",")[0].trim();

export function stepsOf({ trip, places, plans, today }: Facts): NextStep[] {
  const { start_date: from, end_date: until } = trip;
  const isLong = daysBetween(from, until) >= A_WEEK;
  const on = (day: string) =>
    isLong ? formatMonthDay(day) : formatWeekday(day);
  // A maybe is an answer too: she has thought about it.
  const known = plans.filter(({ status }) => status !== "skipped");
  const placed = known.filter(({ on_shelf }) => !on_shelf);
  const journeys = placed.filter(isJourney);
  const there = journeys.find((plan) => plan.day <= from && !goesHome(plan));
  const steps: NextStep[] = [];
  const add = (
    kind: StepKind,
    id: string,
    asks: Asks,
    start: Start & { day: string },
  ) => {
    if (today && start.day < today) return;
    steps.push({ id, kind, asks, start: { adds: "plan", ...start, asks } });
  };

  if (!there) {
    add(
      "there",
      "there",
      {
        title: "How are you getting there?",
        example: `Train ${on(from)} at 9am`,
      },
      { day: from, kind: "travel" },
    );
  }

  const legs = places.length > 0 ? places : [{ name: null, from, to: until }];
  const beds = placed.map((plan) => ({ ...plan, status: "planned" as const }));
  for (const [index, leg] of legs.entries()) {
    const before = legs[index - 1];
    if (before && !journeys.some(({ day }) => isAround(day, leg.from))) {
      add(
        "between",
        `between ${leg.from}`,
        {
          title:
            before.name && leg.name
              ? `How do you get to ${short(leg.name)}?`
              : "How do you get to the next place?",
          example: `${rideWord(there)}${leg.name ? ` to ${short(leg.name)}` : ""} ${on(leg.from)} at 10am`,
        },
        { day: leg.from, kind: "travel" },
      );
    }
    const isLast = index === legs.length - 1;
    // The night before they move on is still here, and the last day has none.
    const nights = eachDay(leg.from, isLast ? until : leg.to).filter(
      (day) => day < until,
    );
    const bare = nightsWithoutAStay(nights, beds);
    // Each run of nights without a bed, since one stay can fill one of them.
    for (const first of bare.filter(
      (day) => !bare.includes(addDays(day, -1)),
    )) {
      let out = addDays(first, 1);
      while (bare.includes(out)) out = addDays(out, 1);
      add(
        "stay",
        `stay ${first}`,
        {
          title:
            bare.length < nights.length
              ? `Where do you sleep on ${on(first)}?`
              : legs.length > 1 && leg.name
                ? `Where are you staying in ${short(leg.name)}?`
                : "Where are you staying?",
          example: `Pine Lodge, ${on(first)} to ${on(out)}`,
        },
        { day: first, stayUntil: out },
      );
    }
  }

  const home = journeys.some(
    (plan) =>
      plan !== there &&
      plan.day >= until &&
      // Out and back on one day needs two of them.
      (goesHome(plan) || from < until || journeys.length > 1),
  );
  if (!home) {
    add(
      "home",
      "home",
      {
        title: "How are you getting home?",
        example: `${rideWord(there)} home ${on(until)} at 2pm`,
      },
      { day: until, kind: "travel" },
    );
  }

  if (!known.some(isSomethingToDo)) {
    const day = today && today > from && today <= until ? today : from;
    add(
      "do",
      "do",
      {
        title: "What do you want to do?",
        example: `Dinner ${on(day)} at 7pm`,
      },
      { day },
    );
  }
  return steps;
}

/** On the day they move on, or the evening before. */
const isAround = (day: string, moving: string) =>
  day === moving || addDays(day, 1) === moving;
