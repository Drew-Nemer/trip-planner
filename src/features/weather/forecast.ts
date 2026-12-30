import "server-only";
import { cacheLife } from "next/cache";
import type { SkyPlace } from "@/features/sky/sun";
import { addDays } from "@/lib/dates";
import { areaAround, readDestination } from "./areas";
import { isStateOrProvince, isWithin } from "./regions";
import {
  type DailyRecords,
  sameTimeBefore,
  type Usual,
  usualOf,
} from "./usual";

export type DayWeather = {
  code: number;
  high: number;
  low: number;
  /** Chance of rain or snow, as a percentage. */
  wet: number | null;
};

export type Forecast = {
  /** Where the forecast is for, as the weather service names it. */
  place: string;
  /** Keyed by day: "2027-01-02". */
  days: Record<string, DayWeather>;
  /** Temperature by hour, keyed "2027-01-02T19". */
  hours: Record<string, number>;
  /**
   * What may fall in the hour up to each one, keyed like `hours`. Missing on
   * an older saved copy.
   */
  falling?: Record<string, { chance: number | null; code: number }>;
  /** Whether temperatures are in Fahrenheit. Unknown on an older saved copy. */
  fahrenheit?: boolean;
};

/** Forecasts reach about two weeks ahead. */
const HORIZON_DAYS = 15;

type Place = {
  name: string;
  latitude: number;
  longitude: number;
  country?: string;
  country_code?: string;
  admin1?: string;
  timezone?: string;
  population?: number;
  feature_code?: string;
};

async function getJson<T>(url: URL): Promise<T> {
  const response = await fetch(url, { signal: AbortSignal.timeout(4000) });
  if (!response.ok) throw new Error(`Weather service said ${response.status}`);
  return response.json() as Promise<T>;
}

async function search(name: string, count: number): Promise<Place[]> {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.search = new URLSearchParams({
    name,
    count: String(count),
    language: "en",
    format: "json",
  }).toString();
  const { results = [] } = await getJson<{ results?: Place[] }>(url);
  return results;
}

/**
 * Finds a typed destination such as "Stowe, VT" or "Lisbon, Portugal". Null
 * for a whole state or region, and for a town that isn't in the state it was
 * said to be in: a town of the same name elsewhere has other weather.
 */
async function findPlace(destination: string): Promise<Place | null> {
  "use cache";
  cacheLife("max");
  const { name, within, area } = readDestination(destination);
  if (!name || area) return null;
  if (!within) {
    const results = await search(name, 10);
    const [first] = results;
    if (!first || !isCountry(first)) return first ?? null;
    // Luxembourg and Singapore are also towns, and the town says more.
    return (
      results.find(
        (place) =>
          !isCountry(place) &&
          place.feature_code?.startsWith("PPL") &&
          place.name === first.name &&
          place.country_code === first.country_code,
      ) ?? first
    );
  }
  const results = await search(name, 100);
  const inside = results.find((place) => isWithin(place, within));
  if (inside) return inside;
  if (isStateOrProvince(within)) return null;
  const around = areaAround(within);
  return (
    (around
      ? results.find(({ country_code }) => country_code === around.country)
      : results[0]) ?? null
  );
}

const isCountry = (place: Place) => !!place.feature_code?.startsWith("PCL");

/** The place a forecast can be made for: a town, never a whole country. */
async function findTown(destination: string): Promise<Place | null> {
  const place = await findPlace(destination);
  return place && !isCountry(place) ? place : null;
}

/** The state or region that was typed, or that the town was said to be in. */
function areaOf(destination: string) {
  const { within, area } = readDestination(destination);
  return area ?? (within ? areaAround(within) : null);
}

/** A town this big is the one that is meant when only its name is typed. */
const WELL_KNOWN = 100_000;

/**
 * The country of a typed destination, as two letters, or null when that would
 * be a guess: "Stowe" alone could be the one in England.
 */
export async function countryOf(destination: string): Promise<string | null> {
  const area = areaOf(destination);
  if (area) return area.country;
  try {
    const place = await findPlace(destination.trim());
    if (!place?.country_code) return null;
    const { within } = readDestination(destination);
    const isSure = within
      ? isWithin(place, within)
      : (place.population ?? 0) >= WELL_KNOWN;
    return isSure ? place.country_code : null;
  } catch {
    return null;
  }
}

/** The middle of the state or region a destination is in, asking nobody. */
export function middleOf(destination: string): SkyPlace | null {
  const area = areaOf(destination);
  return (
    area && {
      latitude: area.latitude,
      longitude: area.longitude,
      timezone: area.timezone,
    }
  );
}

/**
 * Where a typed destination is, for its time zone, sunrise and sunset. For a
 * whole state that is its middle. Null when it cannot be found or the service
 * does not answer.
 */
export async function getSkyPlace(
  destination: string,
): Promise<SkyPlace | null> {
  const middle = middleOf(destination);
  try {
    const place = await findPlace(destination.trim());
    if (!place?.timezone) return middle;
    const { latitude, longitude, timezone } = place;
    return { latitude, longitude, timezone };
  } catch {
    return middle;
  }
}

/** The country a typed destination is in, or null when it can't be found. */
export async function getCountry(
  destination: string,
): Promise<{ code: string; name: string } | null> {
  const area = areaOf(destination);
  if (area)
    return {
      code: area.country,
      name:
        new Intl.DisplayNames("en", { type: "region" }).of(area.country) ??
        area.country,
    };
  try {
    const place = await findPlace(destination.trim());
    return place?.country_code
      ? { code: place.country_code, name: place.country ?? place.country_code }
      : null;
  } catch {
    return null;
  }
}

type ForecastResponse = {
  daily: {
    time: string[];
    weather_code: number[];
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: (number | null)[];
  };
  hourly: {
    time: string[];
    temperature_2m: number[];
    precipitation_probability: (number | null)[];
    weather_code: number[];
  };
};

async function fetchForecast(
  destination: string,
  start: string,
  end: string,
): Promise<Forecast | null> {
  "use cache";
  cacheLife("hours");
  const place = await findTown(destination);
  if (!place) return null;
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    daily:
      "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
    hourly: "temperature_2m,precipitation_probability,weather_code",
    // The United States is the one large place that plans in Fahrenheit.
    temperature_unit: place.country_code === "US" ? "fahrenheit" : "celsius",
    timezone: "auto",
    start_date: start,
    end_date: end,
  }).toString();
  const { daily, hourly } = await getJson<ForecastResponse>(url);
  return {
    place: [place.name, place.admin1].filter(Boolean).join(", "),
    fahrenheit: place.country_code === "US",
    days: Object.fromEntries(
      daily.time.map((day, i) => [
        day,
        {
          code: daily.weather_code[i],
          high: Math.round(daily.temperature_2m_max[i]),
          low: Math.round(daily.temperature_2m_min[i]),
          wet: daily.precipitation_probability_max[i],
        },
      ]),
    ),
    hours: Object.fromEntries(
      hourly.time.map((time, i) => [
        time.slice(0, 13),
        Math.round(hourly.temperature_2m[i]),
      ]),
    ),
    falling: Object.fromEntries(
      hourly.time.map((time, i) => [
        time.slice(0, 13),
        {
          chance: hourly.precipitation_probability[i],
          code: hourly.weather_code[i],
        },
      ]),
    ),
  };
}

/**
 * The forecast for the part of a stay that is close enough to forecast.
 * Weather is a nicety: any failure simply means no weather is shown.
 */
async function getForecast(
  destination: string,
  start: string,
  end: string,
): Promise<Forecast | null> {
  // The server's clock is ahead of the one on the wall in America: from 7 PM
  // in New York it says tomorrow, and the evening would lose its snow.
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = addDays(today, -1);
  const from = start > yesterday ? start : yesterday;
  const horizon = addDays(today, HORIZON_DAYS);
  const to = end < horizon ? end : horizon;
  if (from > to) return null;
  try {
    return await fetchForecast(destination.trim(), from, to);
  } catch {
    return null;
  }
}

/**
 * One forecast for a trip that moves between places: each run of days is
 * forecast for the place the travellers are in.
 */
export async function getRouteForecast(
  legs: { place: string; from: string; to: string }[],
): Promise<Forecast | null> {
  const parts = (
    await Promise.all(
      legs.map((leg) => getForecast(leg.place, leg.from, leg.to)),
    )
  ).filter((part) => part !== null);
  if (parts.length === 0) return null;
  return {
    place: [...new Set(parts.map((part) => part.place))].join(" · "),
    // A route that crosses units is rare; the first stop's unit stands.
    fahrenheit: parts[0].fahrenheit,
    days: Object.assign({}, ...parts.map((part) => part.days)),
    hours: Object.assign({}, ...parts.map((part) => part.hours)),
    falling: Object.assign({}, ...parts.map((part) => part.falling)),
  };
}

async function fetchUsual(
  destination: string,
  start: string,
  end: string,
): Promise<Usual | null> {
  "use cache";
  // These days are over, so what they were like doesn't change.
  cacheLife("max");
  const place = await findTown(destination);
  if (!place) return null;
  const fahrenheit = place.country_code === "US";
  const url = new URL("https://archive-api.open-meteo.com/v1/archive");
  url.search = new URLSearchParams({
    latitude: String(place.latitude),
    longitude: String(place.longitude),
    daily: "temperature_2m_max,temperature_2m_min,rain_sum,snowfall_sum",
    temperature_unit: fahrenheit ? "fahrenheit" : "celsius",
    timezone: "auto",
    start_date: start,
    end_date: end,
  }).toString();
  const { daily } = await getJson<{ daily: DailyRecords }>(url);
  return usualOf(daily, fahrenheit);
}

/**
 * What a stay is usually like, from the same time in the newest year on
 * record: for a trip too far ahead to forecast.
 */
export async function getUsualWeather(
  destination: string,
  start: string,
  end: string,
): Promise<Usual | null> {
  const today = new Date().toISOString().slice(0, 10);
  const { from, to } = sameTimeBefore({ from: start, to: end }, today);
  try {
    return await fetchUsual(destination.trim(), from, to);
  } catch {
    return null;
  }
}
