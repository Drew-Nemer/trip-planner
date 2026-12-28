import { frost } from "@/components/kit/day";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { buildItinerary } from "@/features/itinerary/days";
import { listStops } from "@/features/stops/queries";
import { layOutRoute } from "@/features/stops/route";
import { getTrip } from "@/features/trips/queries";
import { conditionFor } from "@/features/weather/conditions";
import { getRouteForecast } from "@/features/weather/forecast";
import type { Activity, Outfit } from "@/lib/database.types";
import type { Slot } from "./garments";
import styles from "./room/room.module.css";
import { weatherNote } from "./weather-note";

/**
 * The weather this outfit will be worn in, as a small button in the room that
 * says more when tapped, with a red dot when the outfit lacks something for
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
    <Popover>
      <PopoverTrigger
        aria-label={`Weather: ${label}, ${note.forecast}`}
        className={`press ${frost("button")} ${styles.weather}`}
      >
        <Icon className="size-[22px]" aria-hidden />
        {note.nudge && <span className={styles.nudge} aria-hidden />}
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="end"
        className="w-60 rounded-2xl text-[15px] leading-snug"
      >
        {note.forecast}.
        {note.nudge && (
          <span className="mt-1 block font-bold">{note.nudge}</span>
        )}
      </PopoverContent>
    </Popover>
  );
}
