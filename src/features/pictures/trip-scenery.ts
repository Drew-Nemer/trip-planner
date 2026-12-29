import { listActivities } from "@/features/itinerary/queries";
import { listStops } from "@/features/stops/queries";
import { getTrip } from "@/features/trips/queries";
import { type Scene, sceneryFor } from "./scenery";

/** The scenery a trip lies in, from its name, its places and its plans. */
export async function sceneOfTrip(
  spaceKey: string,
  tripId: string,
): Promise<Scene> {
  const [trip, stops, plans] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
  ]);
  return sceneryFor({
    places: [trip.name, ...stops.map(({ place }) => place)],
    plans: plans.filter(({ category }) => category !== "travel"),
  })[0];
}
