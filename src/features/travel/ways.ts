/**
 * The ways that nobody adds a plan for: from where they wake up to the
 * first plan of the day, from the last one to where they sleep, and from any
 * plan back to where they are staying.
 */
import { byTime } from "@/features/itinerary/days";
import { isReturn, isTimeIn } from "@/features/itinerary/kinds";
import { directionsLink, mapQuery } from "@/features/itinerary/maps";
import type { Activity, TravelMode } from "@/lib/database.types";
import {
  type Base,
  backFrom,
  basesOn,
  type Ground,
  overAt,
  sleepsIn,
  staysIn,
} from "./base";
import { guessDrive } from "./between";
import { guessWalk, type Point } from "./distance";
import { type Far, farBetween } from "./far";
import { TRAVEL_MODES } from "./modes";
import { departsBy, onMap, reachedBy } from "./spare";
import { isTheJourney, legKey, type PlanTiming, pointKey } from "./timing";

export type Way = {
  /** The plan it goes to, or comes from. */
  planId: string;
  mode: TravelMode;
  /** Null when the app can't say how long it takes. */
  minutes: number | null;
  /** Worked out from the distance on the map, so it is said as "about". */
  guess: boolean;
  /** How far that is. Null when nobody knows. */
  far: Far | null;
  /** When to set off: "HH:MM". Only on the way to a plan. */
  leaveBy: string | null;
  /** Opens the way in a maps app. */
  directions: string;
};

export type WayBack = Way & { to: Base };

export type DayEnds = {
  day: string;
  /** Where they wake up. */
  start: Base | null;
  /** Where they go to bed, or home on the last day. */
  end: Base | null;
  /** From the start to the first plan somewhere else. */
  first: Way | null;
  /** From the last plan somewhere else to the end. */
  last: Way | null;
};

export type Known = {
  /** Minutes by `legKey`, as looked up. */
  drives: ReadonlyMap<string, number>;
  /** How far those are, in meters. */
  meters: ReadonlyMap<string, number>;
  timings: ReadonlyMap<string, PlanTiming>;
  /** The usual way of getting around on this trip. */
  tripMode: TravelMode;
};

/** A way across the state is still a way home; one across the country isn't. */
const LONGEST_HOME = 720;
const LONGEST_BACK = 240;

type Place = { findOnMap: string | null; point: Point | null };

const isOn = (plan: Activity) =>
  plan.status !== "idea" && plan.status !== "skipped" && !plan.on_shelf;

/** The plans of a day that are somewhere to be, in order. */
const outOn = ({ plans }: Ground, day: string) =>
  plans
    .filter((plan) => plan.day === day && isOn(plan) && !isTimeIn(plan))
    .sort(byTime);

/**
 * Where they are once a plan is over. A train is over where it arrives, and
 * its point on the map is the station it left from, so that is not it.
 */
export function endOf(plan: Activity, { townOn }: Ground): Place {
  const point =
    plan.lat === null || plan.lon === null
      ? null
      : { lat: plan.lat, lon: plan.lon };
  if (departsBy(plan)) return { findOnMap: plan.arrives_at, point: null };
  return { findOnMap: mapQuery(plan, townOn(plan.day)), point };
}

const samePlace = (a: Place, b: Place) =>
  a.point && b.point
    ? pointKey(a.point) === pointKey(b.point)
    : a.findOnMap !== null && a.findOnMap === b.findOnMap;

/** A journey between two points, looked up in either direction or guessed. */
function between(
  from: Point | null,
  to: Point | null,
  mode: TravelMode,
  longest: number,
  { drives, meters }: Known,
): Pick<Way, "minutes" | "guess" | "far"> {
  const unknown = { minutes: null, guess: false, far: null };
  if (!from || !to) return unknown;
  const [a, b] = [pointKey(from), pointKey(to)];
  if (mode === "walk") {
    const minutes = guessWalk(from, to);
    return minutes === null
      ? unknown
      : { minutes, guess: true, far: farBetween(from, to, mode) };
  }
  if (!TRAVEL_MODES[mode].byRoad) return unknown;
  const there = legKey(a, b);
  const key = drives.has(there) ? there : legKey(b, a);
  const minutes = drives.get(key) ?? guessDrive(from, to);
  if (minutes > longest) return unknown;
  const far = farBetween(from, to, mode, meters.get(key));
  return { minutes, guess: !drives.has(key), far };
}

function wayBackTo(
  to: Base,
  plan: Activity,
  ground: Ground,
  known: Known,
): WayBack | null {
  const from = endOf(plan, ground);
  if (!to.findOnMap || samePlace(from, to)) return null;
  // The way they came, unless that was a train.
  const mode = reachedBy(plan, known.tripMode);
  const longest = to.kind === "home" ? LONGEST_HOME : LONGEST_BACK;
  const way = between(from.point, to.point, mode, longest, known);
  return {
    to,
    planId: plan.id,
    mode,
    ...way,
    leaveBy: null,
    directions: directionsLink(
      from.findOnMap,
      to.findOnMap,
      onMap(mode, way.minutes),
    ),
  };
}

/** The way there, as the plan's own leave-by time has it where there is one. */
function wayTo(
  plan: Activity,
  from: Base,
  ground: Ground,
  known: Known,
): Way | null {
  // "Drive to the coast" is itself the way out.
  if (isTheJourney(plan)) return null;
  const to: Place = {
    findOnMap: mapQuery(plan, ground.townOn(plan.day)),
    point:
      plan.lat === null || plan.lon === null
        ? null
        : { lat: plan.lat, lon: plan.lon },
  };
  if (!to.findOnMap || samePlace(from, to)) return null;
  const timing = known.timings.get(plan.id);
  const mode = reachedBy(plan, known.tripMode);
  const longest = from.kind === "home" ? LONGEST_HOME : LONGEST_BACK;
  const way = {
    ...between(from.point, to.point, mode, longest, known),
    // What was typed about the way there goes before the map.
    ...(timing && { minutes: timing.travelMinutes, guess: timing.guess }),
  };
  return {
    planId: plan.id,
    mode,
    ...way,
    leaveBy: timing?.leaveBy ?? null,
    directions: directionsLink(
      from.findOnMap,
      to.findOnMap,
      onMap(mode, way.minutes),
    ),
  };
}

/**
 * The way to bed: from the last plan of a day somewhere else to where the
 * day ends, also when a way back is in the plan already.
 */
export function wayToBed(
  ground: Ground,
  day: string,
  known: Known,
): WayBack | null {
  const { end } = basesOn(ground, day);
  const last = outOn(ground, day).findLast((plan) => !isReturn(plan));
  return end && last ? wayBackTo(end, last, ground, known) : null;
}

/**
 * The way from one plan to another, for somebody who asks: "How far is the
 * rink from the lodge?" Null unless both are on the map, at different places.
 */
export function wayBetween(
  from: Activity,
  to: Activity,
  ground: Ground,
  known: Known,
): Pick<Way, "mode" | "minutes" | "guess" | "far"> | null {
  const start = endOf(from, ground).point;
  const end =
    to.lat === null || to.lon === null ? null : { lat: to.lat, lon: to.lon };
  if (!start || !end || pointKey(start) === pointKey(end)) return null;
  const mode = reachedBy(to, known.tripMode);
  return { mode, ...between(start, end, mode, LONGEST_HOME, known) };
}

/** Where a day starts and ends, and the ways between that and its plans. */
export function dayEnds(ground: Ground, day: string, known: Known): DayEnds {
  const { start, end } = basesOn(ground, day);
  const out = outOn(ground, day);
  const first = out.find((plan) => !isReturn(plan));
  const latest = out.at(-1);
  const planned = latest !== undefined && isReturn(latest);
  return {
    day,
    start,
    end,
    first: start && first ? wayTo(first, start, ground, known) : null,
    // A way back that is a plan of its own already says it.
    last: planned ? null : wayToBed(ground, day, known),
  };
}

/**
 * The way from a plan back to where they are staying then, or home. Null
 * where there is none to take: from the stay itself, and before a way back
 * that is already planned.
 */
export function wayBack(
  plan: Activity,
  ground: Ground,
  known: Known,
): WayBack | null {
  if (!isOn(plan) || isTimeIn(plan) || isReturn(plan)) return null;
  if (plan.category === "lodging") return null;
  const out = outOn(ground, plan.day);
  const next = out
    .slice(out.findIndex(({ id }) => id === plan.id) + 1)
    .find((later) => !ground.apart?.(plan, later));
  if (next && isReturn(next)) return null;
  const to = backFrom(ground, plan);
  // On the day they leave for good no ride leads back to where they slept.
  const leaves = !sleepsIn(staysIn(ground.plans), plan.day);
  if (to?.kind === "stay" && leaves && plan.category === "travel") return null;
  return to && wayBackTo(to, plan, ground, known);
}

/**
 * The drives those ways call for, for looking up: the ends of each day
 * first, then the ways back from everything between.
 */
export function drivesBack(
  ground: Ground,
  tripMode: TravelMode,
): { origin: string; destination: string }[] {
  const drives = new Map<string, { origin: string; destination: string }>();
  const add = (from: Point | null, to: Point | null, mode: TravelMode) => {
    if (!from || !to || !TRAVEL_MODES[mode].byRoad) return;
    const [origin, destination] = [pointKey(from), pointKey(to)];
    if (origin === destination) return;
    // One direction is enough: the way there says how long the way back is.
    if (drives.has(legKey(destination, origin))) return;
    drives.set(legKey(origin, destination), { origin, destination });
  };
  const known: Known = {
    drives: new Map(),
    meters: new Map(),
    timings: new Map(),
    tripMode,
  };
  for (const day of ground.days) {
    const { end, last } = dayEnds(ground, day, known);
    const plan = ground.plans.find(({ id }) => id === last?.planId);
    if (end && plan && last)
      add(endOf(plan, ground).point, end.point, last.mode);
  }
  for (const plan of ground.plans) {
    const back = wayBack(plan, ground, known);
    if (back) add(endOf(plan, ground).point, back.to.point, back.mode);
  }
  return [...drives.values()];
}

/**
 * Where a way back stands in the day, for a plan with no time of its own:
 * after the plan it comes from and before whatever starts as that ends.
 */
export function rightAfter(plan: Activity): number | null {
  const start = overAt({ ...plan, end_time: null });
  const end = overAt(plan);
  if (start === null || end === null) return null;
  return end > start ? end - 1 : start;
}
