import type { TripSpan } from "./trip-views";

/** The page that was open last on this device, and when, in milliseconds. */
export type LeftAt = { href: string; at: number };

/** Long enough for a drive or a dinner. After it the app starts afresh. */
const STILL_THERE = 6 * 60 * 60 * 1000;

/** Reads what was kept, and shrugs at anything else. */
export function readLeft(text: string | null): LeftAt | null {
  if (!text) return null;
  try {
    const left = JSON.parse(text);
    return typeof left?.href === "string" && Number.isFinite(left.at)
      ? { href: left.href, at: left.at }
      : null;
  } catch {
    return null;
  }
}

/**
 * Where the app goes when a phone starts it again. A phone drops an app it
 * needs the room of, so a look at a map can end on the list of trips instead
 * of the day someone was reading. Within six hours, on the same date, it goes
 * back to that page. Otherwise null: open as usual, on what fits the moment.
 *
 * `household` is the start of every address of these trips, "/s/<key>". What
 * another household left behind is never opened.
 */
export function whereToReopen(
  left: LeftAt | null,
  now: number,
  household: string,
): string | null {
  if (!left?.href.startsWith(`${household}/t/`)) return null;
  const since = now - left.at;
  if (since < 0 || since > STILL_THERE) return null;
  // Past midnight "today" is another day than the one that was open.
  const sameDate =
    new Date(left.at).toDateString() === new Date(now).toDateString();
  return sameDate ? left.href : null;
}

/**
 * The trip the app starts in when no page was left open: the one under way,
 * or the only one still to come. With more to choose from, or none, it is
 * null and the list of trips says so.
 */
export function tripToOpen<Trip extends TripSpan>(
  trips: Trip[],
  today: string,
): Trip | null {
  const ahead = trips.filter(({ end_date }) => end_date >= today);
  const now = ahead.filter(({ start_date }) => start_date <= today);
  const [trip, ...more] = now.length > 0 ? now : ahead;
  return trip && more.length === 0 ? trip : null;
}
