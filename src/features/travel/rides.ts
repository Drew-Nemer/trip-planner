/**
 * How long a ride that is a plan of its own takes, when nobody said when it
 * gets in: "Taxi back to the lodge" at 6:15 is not over at 6:15. The road
 * from wherever they are before it says how long, so that whatever comes next
 * isn't thought to have more room than it has.
 */
import type { Activity } from "@/lib/database.types";
import { guessDrive } from "./between";
import { guessWalk } from "./distance";
import { modeOf } from "./modes";
import { type Apart, isTheJourney, legKey, origins, pointKey } from "./timing";

export type Ride = {
  minutes: number;
  /** Worked out from the distance on the map, not looked up. */
  guess: boolean;
  /** The traveller said how long it takes. */
  locked: boolean;
};

/** The same limit the leave-by times use for a drive within a day. */
const LONGEST_DRIVE = 240;

/** The rides with no time to get in, by the plan's id. */
export function rideTimes(
  plans: Activity[],
  /** Minutes by `legKey`, as looked up. */
  drives: ReadonlyMap<string, number>,
  apart?: Apart,
): Map<string, Ride> {
  const rides = new Map<string, Ride>();
  const from = origins(plans, null, apart);
  for (const plan of plans) {
    // With a time to leave of its own, its start is no longer when it goes.
    if (!isTheJourney(plan) || plan.end_time || plan.leave_at) continue;
    if (plan.travel_minutes !== null) {
      const minutes = plan.travel_minutes;
      rides.set(plan.id, { minutes, guess: false, locked: true });
      continue;
    }
    const start = from.get(plan.id);
    if (!start || plan.lat === null || plan.lon === null) continue;
    const end = { lat: plan.lat, lon: plan.lon };
    const [a, b] = [pointKey(start), pointKey(end)];
    const isWalk = modeOf(plan) === "walk";
    const road = isWalk
      ? undefined
      : (drives.get(legKey(a, b)) ?? drives.get(legKey(b, a)));
    const minutes =
      road ?? (isWalk ? guessWalk(start, end) : guessDrive(start, end));
    if (minutes === null || minutes > LONGEST_DRIVE) continue;
    rides.set(plan.id, { minutes, guess: road === undefined, locked: false });
  }
  return rides;
}
