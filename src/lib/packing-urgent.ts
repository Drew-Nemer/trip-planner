import type { Trip } from "./database.types";
import { daysBetween } from "./dates";

/** From this many days before a trip on, what is still to pack is red. */
export const PACK_SOON = 7;

/**
 * Whether what is still to pack is urgent yet. Months ahead it is only a
 * number, in gray. It turns red a week before the first day and stays red
 * through the trip, where the packing is for going home. The one place that
 * decides it, so no two pages disagree. `PackingTone` puts it on a page.
 */
export function packingIsUrgent(
  trip: Pick<Trip, "start_date" | "end_date">,
  today: string,
): boolean {
  return (
    today <= trip.end_date && daysBetween(today, trip.start_date) <= PACK_SOON
  );
}
