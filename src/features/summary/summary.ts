/**
 * A whole trip told in a few lines: how they get there, where they sleep, one
 * line for each day, and how they get home. What is missing stands in its own
 * place as an open line, so the page is read once from top to bottom.
 *
 * It has no rules of its own about what is missing. That comes from `stepsOf`,
 * which the plus asks by too, and what isn't confirmed from `stillOpen`.
 */
import { buildItinerary, byTime } from "@/features/itinerary/days";
import type { TripFinding } from "@/features/itinerary/finding";
import { goesHome } from "@/features/itinerary/fits";
import { isReturn, isTimeIn, isWayBack } from "@/features/itinerary/kinds";
import { isStay } from "@/features/itinerary/slots";
import {
  isJourney,
  type NextStep,
  type StepPlace,
  stepsOf,
} from "@/features/next-step/steps";
import type { Activity, Trip } from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import { dayWordIn, noBedWords, stayWords, wayWords } from "./words";

export type SummaryLine =
  /** One plan: the way somewhere, or a stay. Several in a row share a label. */
  | { is: "plan"; key: string; label: string; plan: Activity; says: string }
  /** Something that isn't there yet, and what to ask for it. */
  | {
      is: "missing";
      key: string;
      label: string;
      says: string;
      step: NextStep;
    }
  | {
      is: "day";
      key: string;
      day: string;
      /** What it is about, in the order of the day. */
      names: Activity[];
      /** In place of the names, when there are none. */
      says: string;
      /** All of it, with what the line leaves out. */
      plans: Activity[];
    };

type Facts = {
  trip: Pick<Trip, "start_date" | "end_date">;
  /** The trip's places in order, with the days spent at each. */
  places: StepPlace[];
  plans: Activity[];
  /** What somebody has said is fine as it is, from `getTripChecks`. */
  fine?: Pick<TripFinding, "kind" | "key">[];
};

const inTime = (a: Activity, b: Activity) =>
  a.day.localeCompare(b.day) || byTime(a, b);

/** Getting up, going back to the hotel and riding across town frame a day. */
const isFrame = (plan: Activity) =>
  isStay(plan) ||
  isTimeIn(plan) ||
  isReturn(plan) ||
  isWayBack(plan) ||
  (plan.category === "travel" && !isJourney(plan));

/**
 * The journeys that begin these plans, one after the other until there is
 * something to do. A flight and the bus from the airport are one way there; the
 * drive to dinner is not part of it.
 */
function firstWays(plans: Activity[]): Activity[] {
  const real = plans.filter((plan) => !isFrame(plan));
  const from = real.findIndex(isJourney);
  if (from === -1) return [];
  const after = real.slice(from).findIndex((plan) => !isJourney(plan));
  return real.slice(from, after === -1 ? undefined : from + after);
}

const lastWays = (plans: Activity[]) => firstWays(plans.toReversed()).reverse();

/** Finds the way there and home among the plans, as `stepsOf` does. */
function endsOf(
  plans: Activity[],
  { start_date: from, end_date: until }: Dates,
) {
  const there = firstWays(
    plans.filter((plan) => plan.day <= from && !goesHome(plan)),
  );
  // Out and back on one day, with nothing between the two.
  const isBack = from === until && there.length > 1;
  const left = plans.filter(
    (plan) => plan.day >= until && !there.includes(plan),
  );
  const own = left.findLastIndex(goesHome);
  const home = lastWays(own === -1 ? left : left.slice(0, own + 1));
  return home.length === 0 && isBack
    ? { there: there.slice(0, -1), home: there.slice(-1) }
    : { there, home };
}
type Dates = Facts["trip"];

/** The way to the next place: on the day itself, or else the evening before. */
function wayTo(day: string, plans: Activity[]): Activity[] {
  const then = firstWays(plans.filter((plan) => plan.day === day));
  if (then.length > 0) return then;
  const before = addDays(day, -1);
  return lastWays(plans.filter((plan) => plan.day === before)).slice(-1);
}

const short = (name: string) => name.split(",")[0].trim();

export function summaryOf({
  trip,
  places,
  plans,
  fine = [],
}: Facts): SummaryLine[] {
  const on = dayWordIn(trip);
  const placed = plans
    .filter(({ status, on_shelf }) => status !== "skipped" && !on_shelf)
    .sort(inTime);
  const { there, home } = endsOf(placed, trip);
  const steps = stepsOf({ trip, places, plans }).filter(
    ({ kind }) =>
      !fine.some((one) =>
        kind === "stay"
          ? one.kind === "no-stay"
          : one.kind === "no-way" && one.key.endsWith(`:${kind}`),
      ),
  );

  const lines: SummaryLine[] = [];
  const add = (
    label: string,
    found: Activity[],
    says: (plan: Activity) => string,
    missing: { step: NextStep; says: string }[] = [],
  ) => {
    for (const plan of found) {
      lines.push({
        is: "plan",
        key: plan.id,
        label,
        plan,
        says: says(plan),
      });
    }
    for (const { step, says } of missing) {
      lines.push({
        is: "missing",
        key: step.id,
        label,
        says,
        step,
      });
    }
  };
  const missing = (kind: NextStep["kind"], id?: string) =>
    steps
      .filter((step) => step.kind === kind && (!id || step.id === id))
      .map((step) => ({ step, says: "Not planned yet" }));
  const way = (plan: Activity) => wayWords(plan, on);

  add("Getting there", there, way, missing("there"));

  const legs =
    places.length > 0
      ? places
      : [{ name: null, from: trip.start_date, to: trip.end_date }];
  // Days before the trip belong to its first place, and later ones to its last.
  const legOf = (day: string) =>
    Math.max(
      0,
      legs.findLastIndex(({ from }) => from <= day),
    );
  const between = legs.map((leg, index) =>
    index === 0
      ? []
      : wayTo(leg.from, placed).filter(
          (plan) => !there.includes(plan) && !home.includes(plan),
        ),
  );
  const onTheWay = new Set([...there, ...between.flat(), ...home]);
  const days = buildItinerary(trip, placed);

  for (const [index, leg] of legs.entries()) {
    if (index > 0) {
      add(
        leg.name ? `To ${short(leg.name)}` : "To the next place",
        between[index],
        way,
        missing("between", `between ${leg.from}`),
      );
    }
    const stays = placed.filter(
      (plan) => isStay(plan) && legOf(plan.day) === index,
    );
    const bare = steps.filter(
      ({ kind, start }) => kind === "stay" && legOf(start.day) === index,
    );
    add(
      "Staying",
      stays,
      (stay) => stayWords(stay, on),
      bare.map((step) => ({
        step,
        says:
          stays.length === 0 && bare.length === 1
            ? "Not planned yet"
            : noBedWords(
                step.start.day,
                step.start.stayUntil ?? addDays(step.start.day, 1),
                on,
              ),
      })),
    );

    for (const { day, activities, checkingOut } of days) {
      if (legOf(day) !== index) continue;
      const names = activities.filter(
        (plan) => !isFrame(plan) && !onTheWay.has(plan),
      );
      const isInTrip = trip.start_date <= day && day <= trip.end_date;
      // The evening before, with only the train on it, is told already.
      if (!isInTrip && names.length === 0) continue;
      lines.push({
        is: "day",
        key: day,
        day,
        names,
        says: activities.some((plan) => onTheWay.has(plan))
          ? "Travel day"
          : "Free",
        plans: [...checkingOut, ...activities].sort((a, b) =>
          byTime(atItsTime(a, day), atItsTime(b, day)),
        ),
      });
    }
  }

  add("Going home", home, way, missing("home"));
  return lines;
}

/** On its last day a stay stands at the hour of its check-out. */
function atItsTime(plan: Activity, day: string): Activity {
  return isStay(plan) && plan.day !== day
    ? { ...plan, start_time: plan.end_time, place_at: null }
    : plan;
}

/** How many names a day's line has room for. */
const MOST = 4;

/** The names a line shows, and the rest. "And 1 more" would take a name's room. */
export function namesShown<Name>(names: Name[]): {
  shown: Name[];
  more: Name[];
} {
  return names.length > MOST + 1
    ? { shown: names.slice(0, MOST), more: names.slice(MOST) }
    : { shown: names, more: [] };
}
