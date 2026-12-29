/**
 * One line about rain, snow, ice or thunder in the next six hours, or nothing.
 * For the day page while the trip is on: it answers "do I need to bring or
 * change something before I go out", which a day's forecast is too broad for.
 *
 * Adapted from trip-planner-public (github.com/sherifrezkalla/trip-planner-public,
 * MIT, Copyright (c) 2026 Trip Planner contributors): the six-hour look ahead
 * with its two levels, from `parseTodayWeather` in `lib/weather.ts`. See
 * THIRD_PARTY_NOTICES.md. The hours it names and the words for snow and ice
 * are Tripkit's own.
 */
import type { Stamp } from "@/lib/clock";
import { addDays, formatTime } from "@/lib/dates";
import type { Forecast } from "./forecast";

const HOURS_AHEAD = 6;
/** A chance of this much is worth a mention, and from the second on it is likely. */
const POSSIBLE = 40;
const LIKELY = 70;

/** From mildest to worst. When several are coming, the worst one is named. */
const KINDS = ["rain", "snow", "ice", "storm"] as const;
export type WetKind = (typeof KINDS)[number];

export type WeatherSoon = {
  kind: WetKind;
  likely: boolean;
  /** The weather code of that hour, for the icon. */
  code: number;
  /** "Snow likely from 4 PM" */
  text: string;
  /** What it may mean for getting about, where there is something to say. */
  detail: string | null;
};

const NAMES: Record<WetKind, string> = {
  rain: "Rain",
  snow: "Snow",
  ice: "Freezing rain",
  storm: "Thunderstorms",
};

const DETAILS: Record<WetKind, string | null> = {
  rain: null,
  snow: "Getting there may take longer.",
  ice: "Roads and steps may be icy.",
  storm: null,
};

/** For an hour the forecast has no weather code to draw. */
const USUAL_CODE: Record<WetKind, number> = {
  rain: 61,
  snow: 71,
  ice: 66,
  storm: 95,
};

const FREEZING_CODES = [56, 57, 66, 67];
const SNOW_CODES = [71, 73, 75, 77, 85, 86];
/** True for a weather code that makes the roads slow: snow, or rain that freezes. */
export function isSnowOrIce(code: number): boolean {
  return SNOW_CODES.includes(code) || FREEZING_CODES.includes(code);
}

/** From here up, the weather codes are for something falling. */
const FALLING = 51;
const THUNDER = 95;

type Known = Pick<Forecast, "hours" | "falling" | "fahrenheit">;

/** "2027-01-02T23" and one hour on is "2027-01-03T00". */
function hourKey(now: Stamp, hoursOn: number): string {
  const total = Number(now.slice(11, 13)) + hoursOn;
  const day = addDays(now.slice(0, 10), Math.floor(total / 24));
  return `${day}T${String(total % 24).padStart(2, "0")}`;
}

function kindOf(
  code: number,
  degrees: number | undefined,
  fahrenheit: boolean,
): WetKind {
  if (code >= THUNDER) return "storm";
  if (FREEZING_CODES.includes(code)) return "ice";
  if (SNOW_CODES.includes(code)) return "snow";
  const freezing = degrees !== undefined && degrees <= (fahrenheit ? 32 : 0);
  // Rain on frozen ground is ice. An hour with a chance of something and no
  // word on what goes by the cold.
  if (freezing) return code >= FALLING ? "ice" : "snow";
  return "rain";
}

/**
 * What is coming in the next six hours, or null when nothing is, or when the
 * forecast does not reach. It never says that the sky stays clear.
 */
export function weatherSoon(
  forecast: Known | null,
  now: Stamp,
): WeatherSoon | null {
  if (!forecast?.falling) return null;
  const { falling, hours, fahrenheit = false } = forecast;

  // The service gives each hour the hour before it: what is stamped 4 PM fell
  // between 3 and 4. So the first one that matters is the coming hour's.
  const ahead = Array.from({ length: HOURS_AHEAD }, (_, index) => {
    const key = hourKey(now, index + 1);
    const hour = falling[key];
    if (!hour) return null;
    const chance = hour.chance ?? 0;
    const here = index === 0 && hour.code >= FALLING;
    if (chance < POSSIBLE && hour.code < THUNDER && !here) return null;
    return {
      index,
      chance,
      code: hour.code,
      kind: kindOf(hour.code, hours[key], fahrenheit),
    };
  }).filter((hour) => hour !== null);
  if (ahead.length === 0) return null;

  const kind = KINDS.findLast((one) => ahead.some((hour) => hour.kind === one));
  const same = ahead.filter((hour) => hour.kind === kind);
  const [first] = same;
  if (!kind || !first) return null;

  const likely = same.some((hour) => hour.chance >= LIKELY);
  const code = same.find((hour) => hour.code >= FALLING)?.code;
  const clock = (index: number) =>
    formatTime(`${hourKey(now, index).slice(11)}:00`);
  // Under way or about to start: when it lets up is the useful part.
  let last = first.index;
  while (same.some((hour) => hour.index === last + 1)) last += 1;
  const when =
    first.index > 0
      ? `from ${clock(first.index)}`
      : last === HOURS_AHEAD - 1
        ? "for the next few hours"
        : `until about ${clock(last + 1)}`;

  return {
    kind,
    likely,
    code: code ?? USUAL_CODE[kind],
    text: `${NAMES[kind]} ${likely ? "likely" : "possible"} ${when}`,
    detail: DETAILS[kind],
  };
}
