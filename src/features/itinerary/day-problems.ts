/**
 * What can go wrong between two plans that follow each other: both at once,
 * too little time to get there or to get ready, a train that has left. The
 * same rules judge the day as it stands and any time the app is about to
 * suggest, so a suggestion can't bring in a problem of its own.
 */
import {
  type Journey,
  journeyBetween,
  type Roads,
} from "@/features/travel/between";
import { type Ride, rideTimes } from "@/features/travel/rides";
import type { Activity } from "@/lib/database.types";
import { ACTIVITY_CATEGORIES } from "./categories";
import { isMoment, isTimeIn, planKind } from "./kinds";
import {
  isFixed,
  runsToTimetable,
  type Span,
  spanOf,
  toMinutes,
} from "./slots";

export type DayContext = Roads & {
  /** True when nobody is at both plans, so they can be at the same time. */
  apart: (a: Activity, b: Activity) => boolean;
  /**
   * For a plan with an outfit, how long before its start getting ready begins.
   * Kept as a length and not a time of day, so it goes along with a plan that
   * is tried out at another hour.
   */
  ready: ReadonlyMap<string, { minutes: number; changing: boolean }>;
  /** How long a ride takes that has no time to get in. */
  rides: ReadonlyMap<string, Ride>;
};

/** Everything the rules need to know about a trip, with calm defaults. */
export function dayContext(
  plans: Activity[],
  known: Partial<Omit<DayContext, "ready" | "rides">> = {},
): DayContext {
  const timings = known.timings ?? new Map();
  const ready = new Map<string, { minutes: number; changing: boolean }>();
  for (const plan of plans) {
    const timing = timings.get(plan.id);
    if (!timing?.getReadyBy || !plan.start_time) continue;
    const minutes = toMinutes(plan.start_time) - toMinutes(timing.getReadyBy);
    if (minutes > 0) ready.set(plan.id, { minutes, changing: timing.changing });
  }
  const drives = known.drives ?? new Map();
  const apart = known.apart ?? (() => false);
  return {
    drives,
    timings,
    tripMode: known.tripMode ?? "drive",
    apart,
    ready,
    rides: rideTimes(plans, drives, apart),
  };
}

export type PairProblem = {
  /**
   * "clash": at the same time. "missed": it leaves without them. "tight":
   * they can't get there by the start. "ready": they can, but not dressed.
   * "close": a flight with little time to spare.
   */
  kind: "clash" | "missed" | "tight" | "ready" | "close";
  /** Whether the day goes wrong as it stands, or it only deserves a look. */
  pressing: boolean;
  /** Minutes the second plan needs between the end of the first and its start. */
  lead: number;
  /** Minutes they are short of that, or that the two plans overlap by. */
  short: number;
  journey: Journey | null;
  /** True when the second starts before the first is over. */
  overlaps: boolean;
};

/** Something to eat with no end time is over within the hour. */
const A_BITE = 60;
/** A plan this long has room for lunch or a photo in the middle of it. */
const HALF_A_DAY = 180;
/** Nobody steps out of these for lunch. */
const NO_BREAKS = new Set(["Show", "Spa"]);
/** Nobody minds being this late for something with no set time. */
const LOOSE = 15;
const SET = 5;
/** A guessed journey has to be this much longer still before it is mentioned. */
const GUESS_SLACK = 10;
/** Getting ready can be hurried by this much. */
const HURRY = 10;
const BEFORE_A_FLIGHT = 60;
const BETWEEN_FLIGHTS = 40;

const isRest = (plan: Activity) =>
  plan.category === "downtime" && !isTimeIn(plan);

const isStop = (plan: Activity) =>
  plan.category === "food" || plan.category === "photo";

/** Both the same finer kind, such as a ski lesson in a day of skiing. */
function sameKind(a: Activity, b: Activity): boolean {
  const kind = planKind(a).label;
  return (
    a.category === b.category &&
    kind === planKind(b).label &&
    kind !== ACTIVITY_CATEGORIES[a.category].label
  );
}

/**
 * True for two plans that overlap and are meant to: lunch in the middle of a
 * day's skiing, a coffee stop on a long drive, anything during a quiet
 * afternoon in.
 */
function goTogether(
  outer: Activity,
  inner: Activity,
  around: Span,
  within: Span,
): boolean {
  if (isRest(outer) || isRest(inner)) return true;
  if (around.end === null) return false;
  if ((within.end ?? within.start + A_BITE) > around.end) return false;
  // Something to eat on the train has no address. Dinner in town has one.
  if (outer.category === "travel") return isStop(inner) && !inner.location;
  return (
    around.end - around.start >= HALF_A_DAY &&
    !NO_BREAKS.has(planKind(outer).label) &&
    (isStop(inner) || sameKind(outer, inner))
  );
}

/**
 * True for two plans that may be at the same time. A suggestion is held to
 * more: it only ever goes on top of time to rest.
 */
function mayOverlap(
  first: Activity,
  second: Activity,
  before: Span,
  after: Span,
  strict: boolean,
): boolean {
  if (strict) return isRest(first) || isRest(second);
  return (
    goTogether(first, second, before, after) ||
    (before.start === after.start && goTogether(second, first, after, before))
  );
}

/** Getting up and going to bed say when a day starts, not what fills it. */
function isAnEdge(plan: Activity): boolean {
  return isMoment(plan) && planKind(plan).label !== "Get ready";
}

/** The minutes two plans share, going by the ends that are known. */
function overlap(before: Span, after: Span): number {
  const ends = [before.end, after.end].filter((end) => end !== null);
  return ends.length > 0 ? Math.min(...ends) - after.start : 0;
}

/** The two in the order they happen, a plan that can't move first in a tie. */
export function inOrder(
  a: Activity,
  b: Activity,
  { tripMode }: Pick<DayContext, "tripMode">,
): [Activity, Activity] {
  const one = spanOf(a)?.start ?? 0;
  const two = spanOf(b)?.start ?? 0;
  if (one === two) {
    return isFixed(b, tripMode) && !isFixed(a, tripMode) ? [b, a] : [a, b];
  }
  return one < two ? [a, b] : [b, a];
}

/**
 * What is wrong between two plans, the second starting no earlier than the
 * first. Null when they are fine as they are, or when too little is known to
 * say. `strict` is for a time the app is about to suggest: nothing is let off,
 * and a plan with no end is taken to last as long as its kind usually does.
 * That would be too much for finding fault with a time somebody picked.
 */
export function pairProblem(
  first: Activity,
  second: Activity,
  context: DayContext,
  strict = false,
): PairProblem | null {
  // A ride nobody gave an end is over when it sets off, and the time it takes
  // goes with the journey after it: an estimate is held to less than an end.
  const ride = context.rides.get(first.id);
  const before = spanOf(first, strict && !ride);
  const after = spanOf(second, strict);
  if (before && ride) before.end = before.start;
  if (!before || !after || isAnEdge(first) || isAnEdge(second)) return null;
  if (context.apart(first, second)) return null;

  const { tripMode } = context;
  const timetable = runsToTimetable(second, tripMode);
  const fixed = isFixed(second, tripMode);
  const journey = withRide(ride, journeyBetween(first, second, context));
  const toBeReady = getsReadyBetween(first, second, context);
  const leadToBeReady = toBeReady && toBeReady + (ride?.minutes ?? 0);
  const lead = Math.max(journey?.minutes ?? 0, leadToBeReady);

  if (after.start === before.start) {
    if (mayOverlap(first, second, before, after, strict)) return null;
    return {
      kind: "clash",
      pressing: true,
      lead,
      short: overlap(before, after),
      journey,
      overlaps: true,
    };
  }
  if (before.end === null) return null;

  const gap = after.start - before.end;
  if (gap < 0) {
    if (mayOverlap(first, second, before, after, strict)) return null;
    return {
      kind: timetable ? "missed" : "clash",
      pressing: true,
      lead,
      short: overlap(before, after),
      journey,
      overlaps: true,
    };
  }

  if (journey) {
    const late = journey.minutes - gap;
    const allowed =
      strict || journey.locked
        ? 1
        : (fixed ? SET : LOOSE) + (journey.guess ? GUESS_SLACK : 0);
    if (late >= allowed) {
      return {
        kind: timetable ? "missed" : "tight",
        pressing: fixed || journey.locked,
        lead,
        short: late,
        journey,
        overlaps: false,
      };
    }
  }
  const undressed = leadToBeReady - gap;
  if (undressed > (strict ? 0 : HURRY)) {
    return {
      kind: "ready",
      pressing: false,
      lead,
      short: undressed,
      journey,
      overlaps: false,
    };
  }
  if (planKind(second).label === "Flight" && !isRest(first)) {
    const needs =
      planKind(first).label === "Flight" ? BETWEEN_FLIGHTS : BEFORE_A_FLIGHT;
    const spare = gap - (journey?.minutes ?? 0);
    if (spare < needs) {
      return {
        kind: "close",
        pressing: false,
        lead: needs + (journey?.minutes ?? 0),
        short: needs - spare,
        journey,
        overlaps: false,
      };
    }
  }
  return null;
}

/** The ride and the way on from where it ends, as one journey. */
function withRide(
  ride: Ride | undefined,
  journey: Journey | null,
): Journey | null {
  if (!ride) return journey;
  return {
    minutes: ride.minutes + (journey?.minutes ?? 0),
    guess: ride.guess || (journey?.guess ?? false),
    locked: ride.locked && (!journey?.minutes || journey.locked),
  };
}

/** What nobody wears to dinner. */
const NEEDS_A_CHANGE = new Set(["Snow", "Water", "Spa"]);

/**
 * How long before the second plan they stop to get ready, when they do it
 * after the first. Someone going from breakfast to the slopes is dressed for
 * the slopes at breakfast, so it only counts when the outfit changes or when
 * the first plan is one that has to be changed out of.
 */
function getsReadyBetween(
  first: Activity,
  second: Activity,
  { ready }: DayContext,
): number {
  const needs = ready.get(second.id);
  if (!needs || isTimeIn(first)) return 0;
  return needs.changing || NEEDS_A_CHANGE.has(planKind(first).label)
    ? needs.minutes
    : 0;
}
