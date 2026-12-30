import { listActivities } from "@/features/itinerary/queries";
import { listStops } from "@/features/stops/queries";
import { getTrip } from "@/features/trips/queries";
import { landsOf, sceneOfWhole } from "./lands";
import type { Scene } from "./scenery";

/** The scenery a trip lies in, for a page that is about all of it. */
export async function sceneOfTrip(
  spaceKey: string,
  tripId: string,
): Promise<Scene> {
  const [trip, stops, plans] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
  ]);
  return sceneOfWhole(landsOf({ trip, stops, plans }));
}
