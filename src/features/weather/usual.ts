import { addDays } from "@/lib/dates";

/** What a stretch of days was like in an earlier year. */
export type Usual = {
  /** An average night and an average day. */
  low: number;
  high: number;
  fahrenheit: boolean;
  /** The share of days with rain, and with snow, from 0 to 1. */
  rainy: number;
  snowy: number;
};

/** One line for each day, as the weather records keep them. */
export type DailyRecords = {
  temperature_2m_max: (number | null)[];
  temperature_2m_min: (number | null)[];
  /** In millimeters. */
  rain_sum: (number | null)[];
  /** In centimeters. */
  snowfall_sum: (number | null)[];
};

/** Fifty-two weeks: the same time of year, on the same weekday. */
const YEAR = 364;
/** A week on either side, so that one odd day doesn't count for much. */
const AROUND = 7;
/** The records run some days behind. */
const BEHIND = 7;

/** The newest dates already on record at the same time of year as a stay. */
export function sameTimeBefore(
  { from, to }: { from: string; to: string },
  today: string,
): { from: string; to: string } {
  const newest = addDays(today, -BEHIND);
  let [start, end] = [addDays(from, -AROUND), addDays(to, AROUND)];
  while (end > newest) {
    [start, end] = [addDays(start, -YEAR), addDays(end, -YEAR)];
  }
  return { from: start, to: end };
}

/** Enough to get wet, and enough to stay on the ground. */
const RAIN_MM = 1;
const SNOW_CM = 1;

/** What the days on record come to, or null when hardly any are. */
export function usualOf(
  daily: DailyRecords,
  fahrenheit: boolean,
): Usual | null {
  const known = (values: (number | null)[]) =>
    values.filter((value) => value !== null);
  const average = (values: number[]) =>
    Math.round(values.reduce((sum, value) => sum + value, 0) / values.length);
  const share = (values: number[], from: number) =>
    values.length === 0
      ? 0
      : values.filter((value) => value >= from).length / values.length;

  const lows = known(daily.temperature_2m_min);
  const highs = known(daily.temperature_2m_max);
  if (lows.length < AROUND || highs.length < AROUND) return null;
  return {
    low: average(lows),
    high: average(highs),
    fahrenheit,
    rainy: share(known(daily.rain_sum), RAIN_MM),
    snowy: share(known(daily.snowfall_sum), SNOW_CM),
  };
}
