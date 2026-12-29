import "server-only";
import { buildItinerary } from "@/features/itinerary/days";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { getTrip } from "@/features/trips/queries";
import { type Forecast, getRouteForecast } from "@/features/weather/forecast";
import { townFor } from "@/features/weather/town-for";
import type { Activity } from "@/lib/database.types";

/** The weather along a trip's route, each day where they are that day. */
export async function tripForecast(
  spaceKey: string,
  tripId: string,
  activities: Activity[],
): Promise<Forecast | null> {
  const [trip, stops] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
  ]);
  const legs = layOutRoute(
    stops,
    buildItinerary(trip, activities).map(({ day }) => day),
  );
  return getRouteForecast(
    legs.map(({ stop, from, to }) => ({
      place: townFor(stop.place, activities),
      from,
      to,
    })),
  );
}
