import "server-only";
import { getTrip } from "@/features/trips/queries";
import { loadTravellers } from "./load-map";
import { fetchRoads, listRoads } from "./roads";
import { keptAmong, type RoadsAnswer } from "./roads-answer";
import { roadsMissing } from "./track";

/**
 * Finds the shapes of a few roads the trip's map still draws as a curve. The
 * map asks again until none are left. `without` are the ones that could not
 * be found before, so that they don't keep the others waiting. `wanted` are
 * the ones the page lacks: what is kept by now, it gets without looking.
 */
export async function findRoads(
  spaceKey: string,
  tripId: string,
  { without, wanted }: { without: string[]; wanted: string[] },
): Promise<RoadsAnswer> {
  const trip = await getTrip(spaceKey, tripId);
  const skip = new Set(without);
  const [{ travellers }, roads] = await Promise.all([
    loadTravellers(spaceKey, trip.id),
    listRoads(spaceKey),
  ]);
  const kept = keptAmong(wanted, roads);
  if (Object.keys(kept).length > 0) return { found: kept, failed: [] };
  const missing = roadsMissing(
    travellers.flatMap(({ days }) => days),
    (key) => roads.has(key) || skip.has(key),
  );
  return fetchRoads(spaceKey, trip.space_id, missing);
}
