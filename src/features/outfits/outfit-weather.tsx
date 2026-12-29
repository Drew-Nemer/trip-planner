import { frost } from "@/components/kit/day";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { conditionFor } from "@/features/weather/conditions";
import type { Activity, Outfit } from "@/lib/database.types";
import type { Slot } from "./garments";
import styles from "./room/room.module.css";
import { WeatherHint } from "./room/weather-hint";
import { tripForecast } from "./trip-forecast";
import { weatherNote } from "./weather-note";

/**
 * The weather this outfit will be worn in, as a small button in the room that
 * says more when tapped. When the outfit lacks something for it, the button
 * says so the first time and wears a red dot. Weather is a nicety: with no forecast, nothing is shown.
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
  outfit: Pick<Outfit, "id" | "day" | "time_of_day" | "day_place">;
  /** The plans this outfit is worn for. */
  wornFor: Activity[];
  activities: Activity[];
  /** The parts of the outfit that have something on. */
  slots: ReadonlySet<Slot>;
}) {
  const forecast = await tripForecast(spaceKey, tripId, activities);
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
        {note.nudge && (
          <WeatherHint outfitId={outfit.id}>{note.nudge}</WeatherHint>
        )}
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
