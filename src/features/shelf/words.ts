import { partOfDay } from "@/features/itinerary/loose-time";
import type { Activity } from "@/lib/database.types";
import { formatTime, formatWeekday } from "@/lib/dates";
import type { Spot, Where } from "./place";

/**
 * Adds "No longer at 8 PM" when a plan has lost its time by going somewhere,
 * so that nobody finds out about it at the restaurant.
 */
export function withLostTime(
  words: string,
  was: Pick<Activity, "start_time">,
  now: Pick<Activity, "start_time">,
): string {
  return was.start_time && !now.start_time
    ? `${words}. No longer at ${formatTime(was.start_time)}`
    : words;
}

/** "Skating is on Saturday, after Lunch", for the notice that offers Undo. */
export function saysWhere(
  title: string,
  where: Where,
  spot: Spot,
  plans: Pick<Activity, "id" | "title">[],
): string {
  if (where.on_shelf) return `${title} is back with your ideas`;
  const day = `${title} is on ${formatWeekday(where.day)}`;
  if (where.start_time) return `${day} at ${formatTime(where.start_time)}`;
  if (spot.to === "beside") {
    const beside = plans.find(({ id }) => id === spot.plan);
    return beside ? `${day}, ${spot.side} ${beside.title}` : day;
  }
  const part = partOfDay(where)?.toLowerCase();
  if (!part) return day;
  // "Saturday afternoon", but "Saturday, around lunch".
  return part === "lunch" || part === "dinner"
    ? `${day}, around ${part}`
    : `${day} ${part}`;
}
