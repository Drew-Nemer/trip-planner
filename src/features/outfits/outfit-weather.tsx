import { buildItinerary } from "@/features/itinerary/days";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { getTrip } from "@/features/trips/queries";
import { conditionFor } from "@/features/weather/conditions";
import { getRouteForecast } from "@/features/weather/forecast";
import type { Activity, Outfit } from "@/lib/database.types";
import type { Slot } from "./garments";
import { weatherNote } from "./weather-note";

/**
 * One line on the weather this outfit will be worn in, and what it lacks for
 * it. Weather is a nicety: with no forecast, nothing is shown.
 */
export async function OutfitWeather({
  spaceKey,
  tripId,
  outfit,
  wornFor,
  activities,
  slots,
}: {
  spaceKey: string;
  tripId: string;
  outfit: Pick<Outfit, "day" | "time_of_day">;
  /** The plans this outfit is worn for. */
  wornFor: Activity[];
  activities: Activity[];
  /** The parts of the outfit that have something on. */
  slots: ReadonlySet<Slot>;
}) {
  const [trip, stops] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
  ]);
  const legs = layOutRoute(
    stops,
    buildItinerary(trip, activities).map(({ day }) => day),
  );
  const forecast = await getRouteForecast(
    legs.map(({ stop, from, to }) => ({ place: stop.place, from, to })),
  );
  const note = forecast && weatherNote(forecast, outfit, wornFor, slots);
  if (!note) return null;
  const { label, icon: Icon } = conditionFor(note.code);

  return (
    <p className="mb-3 flex items-start gap-1.5 text-sm text-muted-foreground">
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>
        <span className="sr-only">{label}. </span>
        {note.forecast}.
        {note.nudge && (
          <span className="font-medium text-ink"> {note.nudge}</span>
        )}
      </span>
    </p>
  );
}
