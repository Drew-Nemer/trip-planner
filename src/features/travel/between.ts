/**
 * How long it takes to get from one plan to the next. What the traveller
 * locked in comes first, then the road time that was looked up. Only when
 * neither is there does the app make a guess from the distance on the map,
 * and it always says that it is one.
 */
import { isTimeIn } from "@/features/itinerary/kinds";
import { toMinutes } from "@/features/itinerary/slots";
import type { Activity, TravelMode } from "@/lib/database.types";
import { DETOUR, guessWalk, kilometres, type Point } from "./distance";
import { TRAVEL_MODES } from "./modes";
import { departsBy } from "./spare";
import { isTheJourney, legKey, type PlanTiming, pointKey } from "./timing";

export { DETOUR, kilometres, type Point };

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

/** The same limit the leave-by times use for a drive within a day. */
const LONGEST_DRIVE = 240;

export function pointOf(plan: Pick<Activity, "lat" | "lon">): Point | null {
  return plan.lat === null || plan.lon === null
    ? null
    : { lat: plan.lat, lon: plan.lon };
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
 * drive that is a plan of its own is the journey, so nothing is added on the
 * way to it. It ends at its place, so the next journey starts there. Where a
 * train or a flight gets in is not known: its address may be either end, so
 * only a locked time counts there.
 */
export function journeyBetween(
  from: Activity,
  to: Activity,
  { drives, timings, tripMode }: Roads,
): Journey | null {
  // How long the drive itself takes, not how long it takes to get to it.
  if (isTheJourney(to) && !to.leave_at) return null;
  if (to.travel_minutes !== null) {
    return { minutes: to.travel_minutes, guess: false, locked: true };
  }
  if (to.leave_at && to.start_time) {
    const minutes = toMinutes(to.start_time) - toMinutes(to.leave_at);
    if (minutes >= 0) return { minutes, guess: false, locked: true };
  }
  if (to.category === "travel" || departsBy(from)) return null;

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
    const minutes = guessWalk(a, b);
    return minutes === null ? null : { minutes, guess: true, locked: false };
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
