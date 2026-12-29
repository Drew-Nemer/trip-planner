import "server-only";
import { getTrip } from "@/features/trips/queries";
import { loadTravellers } from "./load-map";
import { fetchRoads, listRoads } from "./roads";
import type { RoadsAnswer } from "./roads-answer";
import { roadsMissing } from "./track";

/**
 * Finds the shapes of a few roads the trip's map still draws as a curve. The
 * map asks again until none are left. `without` are the ones that could not
 * be found before, so that they don't keep the others waiting.
 */
export async function findRoads(
  spaceKey: string,
  tripId: string,
  without: string[],
): Promise<RoadsAnswer> {
  const trip = await getTrip(spaceKey, tripId);
  const skip = new Set(without);
  const [{ travellers }, roads] = await Promise.all([
    loadTravellers(spaceKey, trip.id),
    listRoads(spaceKey),
  ]);
  const missing = roadsMissing(
    travellers.flatMap(({ days }) => days),
    (key) => roads.has(key) || skip.has(key),
  );
  return fetchRoads(spaceKey, trip.space_id, missing);
}
