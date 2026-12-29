import { kilometres, type Point } from "@/features/travel/distance";
import { stampIn } from "@/lib/clock";

const MINUTE = 60_000;

/** A wall clock reading as if it were UTC, to measure one against another. */
const asUtc = (stamp: string) => Date.parse(`${stamp}:00Z`);

/**
 * The real moment a clock on the wall says `clock` on `day` in a time zone,
 * or null when the zone is unknown. In the hour that a clock change skips,
 * it lands just after the change.
 */
export function momentOf(
  day: string,
  clock: string,
  timeZone: string,
): Date | null {
  const wanted = asUtc(`${day}T${clock.slice(0, 5)}`);
  let moment = wanted;
  // The zone's distance from UTC depends on the moment itself, so a second
  // look settles the hours around a clock change.
  for (let look = 0; look < 2; look += 1) {
    const reads = stampIn(timeZone, new Date(moment));
    if (!reads) return null;
    moment += wanted - asUtc(reads);
  }
  return new Date(Math.round(moment / MINUTE) * MINUTE);
}

/** A day's plans are rarely farther than this from the place it is spent in. */
const AROUND_KM = 300;

/**
 * Whether a place that was looked up by its name is the one that is meant, so
 * that its clock can be trusted. "Vermont" alone is found as a village in
 * Illinois, an hour behind, and a reminder must not come an hour late. The
 * plans say where they really are; without any, the name has to be certain.
 */
export function isThePlace(
  name: string,
  found: Point,
  { isCertain, plans }: { isCertain: boolean; plans: Point[] },
): boolean {
  if (plans.some((plan) => kilometres(plan, found) <= AROUND_KM)) return true;
  // With its state or country it stands, even if the only plan so far is the
  // train station back home.
  return isCertain && (plans.length === 0 || name.includes(","));
}
