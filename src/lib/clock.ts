/** What a clock on the wall says: "2027-01-02T14:05". */
export type Stamp = string;

/**
 * The date and time in a time zone, to the minute, or null when the zone is
 * missing or unknown. The server uses it to draw a page for the traveller's
 * own day before their device has said what time it is there.
 */
export function stampIn(
  timeZone: string | null,
  at: Date = new Date(),
): Stamp | null {
  if (!timeZone) return null;
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(at);
    const part = (type: Intl.DateTimeFormatPartTypes) =>
      parts.find((one) => one.type === type)?.value;
    return `${part("year")}-${part("month")}-${part("day")}T${part("hour")}:${part("minute")}`;
  } catch {
    // Not a zone this runtime knows.
    return null;
  }
}

/** The stamp for a day and a time as they are saved: "19:30:00". */
export function stampAt(day: string, time: string): Stamp {
  return `${day}T${time.slice(0, 5)}`;
}

// A stamp has no zone, so the sums are done as if on a clock that never
// changes for summer time.
const toMs = (stamp: Stamp) => Date.parse(`${stamp}:00Z`);

export function addMinutes(stamp: Stamp, minutes: number): Stamp {
  return new Date(toMs(stamp) + minutes * 60_000).toISOString().slice(0, 16);
}

/** How many minutes until then: below zero once it has passed. */
export function minutesTo(now: Stamp, then: Stamp): number {
  return Math.round((toMs(then) - toMs(now)) / 60_000);
}
