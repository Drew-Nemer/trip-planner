import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { getTrip } from "@/features/trips/queries";
import { getRouteForecast } from "@/features/weather/forecast";
import type { Person } from "@/lib/database.types";
import { eachDay } from "@/lib/dates";
import { coldReason } from "../cold";
import { ColdOffer } from "./cold-offer";

/**
 * Reads the trip's forecast and, when it snows or freezes, offers the list for
 * it. Weather is a nicety: with no forecast there is no offer, and the page
 * never waits for one.
 */
export async function ColdWeather({
  spaceKey,
  tripId,
  people,
}: {
  spaceKey: string;
  tripId: string;
  people: Person[];
}) {
  const [trip, stops] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
  ]);
  const days = eachDay(trip.start_date, trip.end_date);
  const legs = layOutRoute(stops, days);
  const forecast = await getRouteForecast(
    legs.map(({ stop, from, to }) => ({ place: stop.place, from, to })),
  );
  // A forecast starts today at the earliest, so once it lacks the first day
  // the trip has begun and the bags are packed.
  if (!forecast?.days[trip.start_date]) return null;
  const reason = coldReason(forecast);
  return (
    reason && (
      <ColdOffer
        key={tripId}
        reason={reason}
        people={people}
        days={days.length}
      />
    )
  );
}
