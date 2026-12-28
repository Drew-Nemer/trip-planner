"use server";

import { addStop } from "@/features/stops/actions";
import { getTrip } from "@/features/trips/queries";

/**
 * Answers "Where are you going?" from the Overview: the place becomes the
 * trip's first stop, from its first day.
 */
export async function addPlace(
  spaceKey: string,
  tripId: string,
  place: string,
) {
  const trip = await getTrip(spaceKey, tripId);
  const form = new FormData();
  form.set("place", place.slice(0, 120));
  form.set("arrive_on", trip.start_date);
  const result = await addStop(spaceKey, trip.id, form);
  // Thrown, so the box keeps what was typed and says it did not save.
  if (!result.ok) throw new Error(result.error);
}
