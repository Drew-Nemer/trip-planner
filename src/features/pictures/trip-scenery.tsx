import { listActivities } from "@/features/itinerary/queries";
import { listStops } from "@/features/stops/queries";
import { getTrip } from "@/features/trips/queries";
import { sceneryFor } from "./scenery";
import { SceneryPicture } from "./scenery-picture";

/**
 * The trip's own scenery behind a page that is not a scene itself, such as
 * the to-dos. It stays still while the page scrolls over it. What the page
 * says goes on a frosted panel, never straight on the picture.
 */
export async function TripScenery({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  const [trip, stops, plans] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listActivities(spaceKey, tripId),
  ]);
  const [scene] = sceneryFor({
    places: [trip.name, ...stops.map(({ place }) => place)],
    plans: plans.filter(({ category }) => category !== "travel"),
  });
  return (
    <SceneryPicture scene={scene} className="fixed inset-0 -z-1 h-lvh w-full" />
  );
}
