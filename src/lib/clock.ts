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
