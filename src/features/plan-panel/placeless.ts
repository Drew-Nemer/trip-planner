import { toMinutes } from "@/features/day-list/row-style";
import type { Placeless } from "@/features/places/suggest";
import type { Activity } from "@/lib/database.types";

/** A plan whose place is still to be found, or null when it has one. */
export function placelessOf({
  title,
  category,
  day,
  start_time,
  place_at,
  location,
  goes_to,
}: Activity): Placeless | null {
  if (location || goes_to) return null;
  const at = start_time ? toMinutes(start_time) : place_at;
  return { title, category, day, at: at && Math.min(at, 24 * 60) };
}

/** The others that say something of where it may be. */
export const placedBeside = (plans: Activity[], id: string): Activity[] =>
  plans.filter(
    (plan) =>
      plan.id !== id && (plan.location !== null || plan.category === "lodging"),
  );
