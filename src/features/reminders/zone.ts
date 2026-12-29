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
