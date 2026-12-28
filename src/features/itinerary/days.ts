import type { Activity, Trip } from "@/lib/database.types";
import { eachDay } from "@/lib/dates";

export type ItineraryDay = {
  day: string;
  /** What starts on this day, timed entries first in time order. */
  activities: Activity[];
  /** Where the travellers sleep tonight. */
  staying: Activity[];
  /** Stays that end today. */
  checkingOut: Activity[];
};

/** Timed plans first, in time order; the rest in the order they were added. */
export function byTime(a: Activity, b: Activity): number {
  if (a.start_time && b.start_time) {
    return a.start_time.localeCompare(b.start_time);
  }
  if (a.start_time) return -1;
  if (b.start_time) return 1;
  return a.created_at.localeCompare(b.created_at);
}

/**
 * Lays a trip's activities out day by day. Every day of the trip appears even
 * when empty, and so does any day outside the trip's dates that has something
 * on it, such as travel the evening before.
 */
export function buildItinerary(
  trip: Pick<Trip, "start_date" | "end_date">,
  activities: Activity[],
): ItineraryDay[] {
  const days = new Set(eachDay(trip.start_date, trip.end_date));
  for (const activity of activities) days.add(activity.day);

  const stays = activities.filter(
    (activity) => activity.category === "lodging" && activity.end_day,
  );
  // Checking out is something on a day too, even a day after the trip ends.
  for (const stay of stays) days.add(stay.end_day as string);

  return [...days].sort().map((day) => ({
    day,
    activities: activities.filter((a) => a.day === day).sort(byTime),
    staying: stays
      .filter((s) => s.day <= day && day < (s.end_day as string))
      .sort((a, b) => a.day.localeCompare(b.day)),
    checkingOut: stays.filter((s) => s.end_day === day && s.day !== day),
  }));
}

/**
 * What to call a stay in a sentence: its name, or a plain phrase when it was
 * never given one ("Back to where you’re staying").
 */
export function stayPhrase(title: string): string {
  const name = stayName(title);
  return /^place to stay$/i.test(name.trim()) ? "where you’re staying" : name;
}

/** A stay's name without the verb: "Check in at Green Mountain Inn" is "Green Mountain Inn". */
export function stayName(title: string): string {
  return (
    title.replace(/^check(ing)?[\s-]?in(\s+(at|to))?\s+(the\s+)?/i, "") || title
  );
}
