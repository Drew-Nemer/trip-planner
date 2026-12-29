import type { DayWeather, Forecast } from "@/features/weather/forecast";
import type { Outfit } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import type { Slot } from "./garments";
import { type DayPart, partOf } from "./place";

/** Below this an outfit wants something warm over it; 50°F. */
const COLD_C = 10;
/** Above this a coat is likely too much; 77°F. */
const HOT_C = 25;
/** A chance of rain or snow worth dressing for, in percent. */
const WET = 50;
/** A spread this wide while an outfit is on wants a layer that comes off; 14°F. */
const SWING_C = 8;
/** At or above this at the cool end, a swing needs no layer; 64°F. */
const MILD_C = 18;

/** Roughly when each time of day falls, for an outfit tied to no plan. */
const HOUR: Record<NonNullable<Outfit["time_of_day"]>, number | null> = {
  travel: null,
  morning: 9,
  daytime: 13,
  afternoon: 15,
  evening: 19,
};

/** And for one that has its own place between the plans of a day. */
const PART_HOUR: Record<DayPart, number> = {
  morning: 9,
  afternoon: 15,
  evening: 19,
};

function hourOf({ day_place, time_of_day }: Worn): number | null {
  if (day_place != null) return PART_HOUR[partOf(day_place)];
  return time_of_day ? HOUR[time_of_day] : null;
}

type Occasion = { title: string | null; day: string; hour: number | null };

export type WeatherNote = {
  /** The day's weather code, for the icon. */
  code: number;
  /** What the forecast says, such as "22° for Dinner at Doc Ponds, Fri, Jan 1". */
  forecast: string;
  /** What the outfit lacks for that weather, if anything. Never an order. */
  nudge: string | null;
};

type Known = Pick<Forecast, "days" | "hours" | "fahrenheit">;
type Worn = Pick<Outfit, "day" | "time_of_day"> &
  Partial<Pick<Outfit, "day_place">>;
type WornFor = { title: string; day: string; start_time: string | null }[];

/** Each time an outfit is worn that the forecast reaches. */
function momentsOf(forecast: Known, outfit: Worn, wornFor: WornFor) {
  const occasions: Occasion[] =
    wornFor.length > 0
      ? wornFor.map((plan) => ({
          title: plan.title,
          day: plan.day,
          hour: plan.start_time ? Number(plan.start_time.slice(0, 2)) : null,
        }))
      : outfit.day
        ? [
            {
              title: null,
              day: outfit.day,
              hour: hourOf(outfit),
            },
          ]
        : [];

  return occasions.flatMap((occasion) => {
    const weather: DayWeather | undefined = forecast.days[occasion.day];
    if (!weather) return [];
    const at =
      occasion.hour === null
        ? undefined
        : forecast.hours[
            `${occasion.day}T${String(occasion.hour).padStart(2, "0")}`
          ];
    return [{ ...occasion, weather, at }];
  });
}

const inCelsius = (degrees: number, fahrenheit: boolean) =>
  fahrenheit ? ((degrees - 32) * 5) / 9 : degrees;

/** What it will be like out the first time an outfit is worn. */
export function airFor(
  forecast: Known,
  outfit: Worn,
  wornFor: WornFor,
): { degrees: number; feels: "cold" | "mild" | "hot" } | null {
  const [first] = momentsOf(forecast, outfit, wornFor);
  if (!first || forecast.fahrenheit === undefined) return null;
  const degrees = first.at ?? first.weather.high;
  const celsius = inCelsius(degrees, forecast.fahrenheit);
  return {
    degrees,
    feels: celsius < COLD_C ? "cold" : celsius > HOT_C ? "hot" : "mild",
  };
}

/**
 * The weather an outfit will be worn in, and whether it is dressed for it.
 * Says nothing when the day is beyond the forecast or not known yet.
 */
export function weatherNote(
  forecast: Known,
  outfit: Worn,
  wornFor: WornFor,
  slots: ReadonlySet<Slot>,
): WeatherNote | null {
  const moments = momentsOf(forecast, outfit, wornFor);
  if (moments.length === 0) return null;

  // The coldest moment is the one to dress for.
  const coldest = moments.reduce((a, b) =>
    (b.at ?? b.weather.low) < (a.at ?? a.weather.low) ? b : a,
  );
  const when = formatShortDay(coldest.day);
  const said =
    coldest.at === undefined
      ? `${when}: high ${coldest.weather.high}°, low ${coldest.weather.low}°`
      : `${coldest.at}°${coldest.title ? ` for ${coldest.title}` : ""}, ${when}`;
  const wet = Math.max(...moments.map((moment) => moment.weather.wet ?? 0));

  return {
    code: coldest.weather.code,
    forecast: wet >= WET ? `${said}, ${wet}% chance of rain or snow` : said,
    nudge: nudgeFor(
      forecast.fahrenheit,
      Math.min(...moments.map((moment) => moment.at ?? moment.weather.low)),
      Math.max(...moments.map((moment) => moment.at ?? moment.weather.high)),
      wet,
      slots,
    ),
  };
}

function nudgeFor(
  fahrenheit: boolean | undefined,
  low: number,
  high: number,
  wet: number,
  slots: ReadonlySet<Slot>,
): string | null {
  // An empty outfit lacks everything; and without the unit, numbers mean nothing.
  if (fahrenheit === undefined || slots.size === 0) return null;
  const celsius = (degrees: number) => inCelsius(degrees, fahrenheit);
  const covered = slots.has("layer");
  if (celsius(low) < COLD_C && !covered) {
    return "Nothing warm goes over this yet.";
  }
  if (wet >= WET && !covered) return "Nothing goes over this if it is wet.";
  // Cool at one end and warm at the other: a layer that comes off is what
  // lets one outfit do both, so it is never called too warm here.
  if (celsius(high) - celsius(low) >= SWING_C && celsius(low) < MILD_C) {
    return covered
      ? null
      : `A ${Math.round(high - low)}° swing while this is on, and no layer to take off.`;
  }
  if (celsius(high) > HOT_C && covered) {
    return "The layer may be too warm for this.";
  }
  return null;
}
