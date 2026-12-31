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

/** What says where in its day a plan comes. */
export type Timed = Pick<Activity, "start_time" | "place_at" | "created_at">;

/** Where a plan stands in its day, in minutes, or null for the end of it. */
export function standsAt(plan: Pick<Activity, "start_time" | "place_at">) {
  if (!plan.start_time) return plan.place_at ?? null;
  const [hours, minutes] = plan.start_time.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * The order of a day: by time, with a plan that has none where it was put
 * among the others. One that was never put anywhere comes at the end, in the
 * order they were added.
 */
export function byTime(a: Timed, b: Timed): number {
  const [one, other] = [standsAt(a), standsAt(b)];
  if (one !== null && other !== null && one !== other) return one - other;
  if (one === null && other !== null) return 1;
  if (one !== null && other === null) return -1;
  // At the same minute a real time goes first.
  if (Boolean(a.start_time) !== Boolean(b.start_time)) {
    return a.start_time ? -1 : 1;
  }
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

  // Nobody sleeps in one that was skipped, or checks out of it.
  const stays = activities.filter(
    (activity) =>
      activity.category === "lodging" &&
      activity.end_day &&
      activity.status !== "skipped",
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

/** "the lodge" for "The lodge", and any other name as it is. */
export const stayInSentence = (title: string) =>
  stayPhrase(title).replace(/^The /, "the ");

/** "the lodge", "the hotel", or null when the name says neither. */
export function stayWord(name: string): string | null {
  const kind =
    /\b(lodge|hotel|inn|cabin|chalet|cottage|resort|hostel|motel|house|apartment|condo)\b/i.exec(
      name,
    )?.[1];
  return kind ? `the ${kind.toLowerCase()}` : null;
}

/** A stay's name without the verb: "Check in at Green Mountain Inn" is "Green Mountain Inn". */
export function stayName(title: string): string {
  return (
    title.replace(/^check(ing)?[\s-]?in(\s+(at|to))?\s+(the\s+)?/i, "") || title
  );
}
