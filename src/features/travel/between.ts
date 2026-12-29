/**
 * How long it takes to get from one plan to the next. What the traveller
 * locked in comes first, then the road time that was looked up. Only when
 * neither is there does the app make a guess from the distance on the map,
 * and it always says that it is one.
 */
import { isTimeIn } from "@/features/itinerary/kinds";
import { toMinutes } from "@/features/itinerary/slots";
import type { Activity, TravelMode } from "@/lib/database.types";
import { TRAVEL_MODES } from "./modes";
import { legKey, type PlanTiming, pointKey } from "./timing";

export type Point = { lat: number; lon: number };

export type Journey = {
  minutes: number;
  /** Worked out from the distance on the map, so it is said as "about". */
  guess: boolean;
  /** The traveller said how long it takes, or when to leave. */
  locked: boolean;
};

export type Roads = {
  /** Minutes by `legKey`, as looked up. */
  drives: ReadonlyMap<string, number>;
  timings: ReadonlyMap<string, PlanTiming>;
  /** The usual way of getting around on this trip. */
  tripMode: TravelMode;
};

const EARTH_KM = 6371;
/** Roads are longer than the straight line between two places. */
const DETOUR = 1.4;
const WALK_KM_PER_HOUR = 4.5;
/** Farther than this on foot is more likely a wrong pin, or not a walk. */
const LONGEST_WALK_KM = 6;
/** The same limit the leave-by times use for a drive within a day. */
const LONGEST_DRIVE = 240;

export function pointOf(plan: Pick<Activity, "lat" | "lon">): Point | null {
  return plan.lat === null || plan.lon === null
    ? null
    : { lat: plan.lat, lon: plan.lon };
}

/** The straight line between two points on the map, in kilometres. */
export function kilometres(a: Point, b: Point): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const lat = rad(b.lat - a.lat);
  const lon = rad(b.lon - a.lon);
  const h =
    Math.sin(lat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(lon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/** A drive guessed from the distance: slower near town, faster farther out. */
export function guessDrive(a: Point, b: Point): number {
  const road = kilometres(a, b) * DETOUR;
  const near = Math.min(road, 20);
  return Math.round((near / 40 + (road - near) / 80) * 60);
}

/** "about 190 miles", rounded so that it does not look measured. */
export function aboutMiles(km: number): string {
  const miles = km * 0.621371;
  const step = miles < 100 ? 5 : 10;
  return `about ${Math.max(step, Math.round(miles / step) * step)} miles`;
}

/**
 * The journey from one plan to another, or null when nothing can be said. A
 * drive that is a plan of its own is the journey, so nothing is added on top
 * of it. Where a train or a flight leaves from is not known either: its
 * address may be either end, so only a locked time counts there.
 */
export function journeyBetween(
  from: Activity,
  to: Activity,
  { drives, timings, tripMode }: Roads,
): Journey | null {
  if (to.travel_minutes !== null) {
    return { minutes: to.travel_minutes, guess: false, locked: true };
  }
  if (to.leave_at && to.start_time) {
    const minutes = toMinutes(to.start_time) - toMinutes(to.leave_at);
    if (minutes >= 0) return { minutes, guess: false, locked: true };
  }
  if (from.category === "travel" || to.category === "travel") return null;

  const a = pointOf(from);
  const b = pointOf(to);
  if (!b) return null;
  if (!a) {
    // Getting ready or a nap has no place of its own. They set off from
    // wherever the leave-by time says they do.
    const known = isTimeIn(from) ? timings.get(to.id) : undefined;
    return known
      ? { minutes: known.travelMinutes, guess: false, locked: false }
      : null;
  }
  if (pointKey(a) === pointKey(b)) {
    return { minutes: 0, guess: false, locked: false };
  }
  const mode = to.travel_mode ?? tripMode;
  if (mode === "walk") {
    const km = kilometres(a, b);
    return km > LONGEST_WALK_KM
      ? null
      : {
          minutes: Math.round(((km * 1.25) / WALK_KM_PER_HOUR) * 60),
          guess: true,
          locked: false,
        };
  }
  if (!TRAVEL_MODES[mode].byRoad) return null;
  const road =
    drives.get(legKey(pointKey(a), pointKey(b))) ??
    drives.get(legKey(pointKey(b), pointKey(a)));
  const minutes = road ?? guessDrive(a, b);
  return minutes > LONGEST_DRIVE
    ? null
    : { minutes, guess: road === undefined, locked: false };
}
