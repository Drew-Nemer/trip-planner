/**
 * What the map draws of a trip for one person: the places of each day in the
 * order they are at them, and the ways between those. A day starts where they
 * woke up and ends where they go to bed, so the hotel holds it together.
 */
import type { Stop } from "@/features/board/stops";
import { isReturn } from "@/features/itinerary/kinds";
import {
  type Base,
  basesOn,
  type Ground,
  overAt,
} from "@/features/travel/base";
import { pointOf } from "@/features/travel/between";
import type { Point } from "@/features/travel/distance";
import { modeOf, TRAVEL_MODES } from "@/features/travel/modes";
import { departsBy, reachedBy } from "@/features/travel/spare";
import {
  isTheJourney,
  legKey,
  origins,
  type PlanTiming,
  pointKey,
} from "@/features/travel/timing";
import type { Activity, TravelMode } from "@/lib/database.types";

/** A place they are at, or a plan that nobody knows the place of. */
export type Halt = {
  key: string;
  day: string;
  /** Null for where the day starts or ends, which nobody added a plan for. */
  stop: Stop | null;
  /** Set where the day starts or ends. */
  base: Base | null;
  /** Its own place on the map. Null while nobody knows it. */
  point: Point | null;
  /** When it starts and when it is over, in minutes of its day. */
  from: number | null;
  to: number | null;
  /** When they set off for it. */
  leave: number | null;
};

/** One stretch of the route, from door to door. */
export type Way = {
  from: Point;
  to: Point;
  mode: TravelMode;
};

export type Track = {
  halts: Halt[];
  /** From each halt to the next. Empty where they stay where they are. */
  ways: Way[][];
};

export type MapDay = Track & {
  day: string;
  /** The town they are in, where the trip has any. */
  town: string | null;
  /** Ideas that have a place: on the map, but not on the way. */
  maybes: Halt[];
  /** Plans that could be on the map, if only somebody said where they are. */
  missing: Stop[];
};

type Knows = {
  ground: Ground;
  timings: ReadonlyMap<string, PlanTiming>;
  tripMode: TravelMode;
};

const minutes = (clock: string) =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

const isMaybe = ({ plan }: Stop) => plan.status === "idea";
const isOff = ({ plan }: Stop) => plan.status === "skipped";

/** A drive of their own is all way: it needs no place, its ends have one. */
const isOnlyWay = (plan: Activity) => {
  const mode = modeOf(plan);
  return (
    plan.category === "travel" &&
    mode !== null &&
    TRAVEL_MODES[mode].ownPace &&
    !isReturn(plan)
  );
};

/** Whether somebody could say where a plan is, and nobody has. */
export const lacksPlace = ({ plan, checkOut }: Stop) =>
  pointOf(plan) === null && !checkOut && !isReturn(plan) && !isOnlyWay(plan);

function haltOf(stop: Stop, { timings }: Knows): Halt {
  const { plan, time, checkOut } = stop;
  const leaveBy = timings.get(plan.id)?.leaveBy;
  const isStay = plan.category === "lodging";
  const from = time ? minutes(time) : null;
  return {
    key: stop.id,
    day: stop.day,
    stop,
    base: null,
    point: pointOf(plan),
    from,
    // A stay's end is its check-out, days later.
    to: isStay ? from : overAt(plan),
    leave: leaveBy && !checkOut ? minutes(leaveBy) : null,
  };
}

const baseHalt = (base: Base, day: string, end: "start" | "end"): Halt => ({
  key: `${end}-${day}`,
  day,
  stop: null,
  base,
  point: base.point,
  from: null,
  to: null,
  leave: null,
});

/**
 * How they get to a place: the way they said, or what they are on. `since` is
 * a plan without a place that comes in between.
 */
function modeTo(
  to: Halt,
  from: Halt | undefined,
  since: Halt | undefined,
  tripMode: TravelMode,
): TravelMode {
  // On a train they are on it until the next place that is known.
  const ride = from?.stop && departsBy(from.stop.plan);
  if (ride) return ride;
  // "Drive to the coast" says how they get to what comes after it.
  const drive =
    since?.stop && isOnlyWay(since.stop.plan) && modeOf(since.stop.plan);
  if (drive) return drive;
  // Back to bed they go the way they came.
  const plan = (to.stop ?? from?.stop)?.plan;
  return plan ? reachedBy(plan, tripMode) : tripMode;
}

const wayOf = (from: Point, to: Point, mode: TravelMode): Way[] =>
  pointKey(from) === pointKey(to) ? [] : [{ from, to, mode }];

/**
 * Nobody drives to the coast and comes back to check out. The hour of a
 * check-out is the last one it can be, so it goes before a journey, and
 * before what is still going on at that hour.
 */
function outFirst(stops: Stop[]): Stop[] {
  const sorted = [...stops];
  for (const stop of stops) {
    if (!stop.checkOut || !stop.time) continue;
    const hour = minutes(stop.time);
    const now = sorted.indexOf(stop);
    const to = sorted.findIndex(
      ({ plan, time, checkOut }, index) =>
        index < now &&
        !checkOut &&
        (time === stop.time ||
          (overAt(plan) ?? 0) > hour ||
          (plan.category === "travel" &&
            (!isReturn(plan) || isTheJourney(plan)))),
    );
    if (to === -1) continue;
    sorted.splice(now, 1);
    sorted.splice(to, 0, stop);
  }
  return sorted;
}

/**
 * One day of somebody's trip. The way leads from the place they wake up to
 * each plan and back to where they sleep. After a long gap the app counts on
 * them having been back at the hotel, for when to leave, and so does the map.
 */
export function trackOf(day: string, stops: Stop[], knows: Knows): MapDay {
  const { ground } = knows;
  const { start, end } = basesOn(ground, day);
  const firm = outFirst(stops.filter((stop) => !isMaybe(stop) && !isOff(stop)));
  const halts = [
    ...(start ? [baseHalt(start, day, "start")] : []),
    ...firm.map((stop, index) => {
      const halt = haltOf(stop, knows);
      const next = firm[index + 1]?.time;
      // Checked out before its hour, at one that nobody knows.
      const isEarly = stop.checkOut && stop.time && next && next < stop.time;
      return isEarly ? { ...halt, from: null, to: null } : halt;
    }),
    ...(end ? [baseHalt(end, day, "end")] : []),
  ];
  const reachedFrom = origins(
    ground.plans,
    ground.home?.point ?? null,
    ground.apart,
  );
  const ways: Way[][] = [];
  /** The last place that is known, and the plan after it that has none. */
  let last: Halt | undefined;
  let since: Halt | undefined;
  for (const halt of halts) {
    if (halt !== halts[0]) {
      const mode = modeTo(halt, last, since, knows.tripMode);
      const origin = halt.stop && reachedFrom.get(halt.stop.plan.id);
      const isFromBase =
        origin?.category === "lodging" || (origin && origin.id === "home");
      const via =
        last?.point && isFromBase && halt.point && !departs(last)
          ? { lat: origin.lat, lon: origin.lon }
          : null;
      ways.push(
        !last?.point || !halt.point
          ? []
          : via
            ? [
                ...wayOf(last.point, via, backMode(last, mode, knows)),
                ...wayOf(via, halt.point, mode),
              ]
            : wayOf(last.point, halt.point, mode),
      );
    }
    if (halt.point) {
      last = halt;
      since = undefined;
    } else {
      since = halt;
    }
  }
  return {
    day,
    town: ground.townOn(day) ?? null,
    halts,
    ways,
    maybes: stops
      .filter((stop) => isMaybe(stop) && pointOf(stop.plan))
      .map((stop) => haltOf(stop, knows)),
    missing: stops.filter((stop) => !isOff(stop) && lacksPlace(stop)),
  };
}

const departs = ({ stop }: Halt) =>
  stop !== null && departsBy(stop.plan) !== null;

const backMode = (from: Halt, mode: TravelMode, { tripMode }: Knows) =>
  from.stop ? reachedBy(from.stop.plan, tripMode) : mode;

/**
 * The days as one way. The nights in between are not places to stop at, only
 * on the way: what is left of them is home, at either end.
 */
export function joinDays(days: Track[]): Track {
  const halts: Halt[] = [];
  const ways: Way[][] = [];
  /** What they went along since the last place to stop at. */
  let along: Way[] = [];
  const all = days.flatMap((day) => day.halts);
  for (const { halts: ofDay, ways: between } of days) {
    for (const [index, halt] of ofDay.entries()) {
      along.push(...(index > 0 ? between[index - 1] : []));
      const isEnd = halt === all[0] || halt === all.at(-1);
      if (!halt.stop && !(isEnd && halt.base?.kind === "home")) continue;
      if (halts.length > 0) ways.push(along);
      halts.push(halt);
      along = [];
    }
  }
  // Nothing to stop at, but a night with a place is still a place.
  if (halts.length === 0) {
    const night = all.find(({ point }) => point);
    return { halts: night ? [night] : [], ways: [] };
  }
  return { halts, ways };
}

/** The keys a road is kept under, on the way there and on the way back. */
export function roadKeys({ from, to }: Way): [string, string] {
  const [a, b] = [pointKey(from), pointKey(to)];
  return [legKey(a, b), legKey(b, a)];
}

/** The roads the map would draw and has no shape of, each of them once. */
export function roadsMissing(
  days: Track[],
  isKnown: (key: string) => boolean,
): Way[] {
  const missing = new Map<string, Way>();
  for (const way of days.flatMap(({ ways }) => ways.flat())) {
    if (!TRAVEL_MODES[way.mode].byRoad) continue;
    const [there, back] = roadKeys(way);
    if ([there, back].some((key) => isKnown(key) || missing.has(key))) continue;
    missing.set(there, way);
  }
  return [...missing.values()];
}
