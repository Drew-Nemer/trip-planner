/** Turns what the map's search found into places a person can pick from. */
import type { Point } from "./distance";

export type Match = {
  /** The place's own name, or else its street with the number. */
  name: string;
  /** Short: "16 Main St, Stowe, VT" or "Via Roma 5, Rome, Italy". */
  address: string;
  point: Point;
};

/** One result of Nominatim's search, in its `jsonv2` format. */
export type Found = {
  lat: string;
  lon: string;
  name?: string;
  display_name?: string;
  address?: Record<string, string>;
};

/** Where the number goes before the street. Elsewhere it goes after. */
const NUMBER_FIRST = new Set(["us", "ca", "gb", "ie", "au", "nz", "fr"]);

const TOWNS = ["city", "town", "village", "hamlet", "municipality"];

function streetOf({ road, house_number, country_code }: Found["address"] & {}) {
  if (!road || !house_number) return road;
  return NUMBER_FIRST.has(country_code)
    ? `${house_number} ${road}`
    : `${road} ${house_number}`;
}

/** "VT" where people write it so, and otherwise the country. */
function regionOf(address: Found["address"] & {}) {
  const { country_code, state, country } = address;
  if (country_code !== "us" && country_code !== "ca") return country;
  return address["ISO3166-2-lvl4"]?.split("-")[1] ?? state ?? country;
}

function asMatch({ lat, lon, name, display_name, address = {} }: Found) {
  const point = { lat: Number(lat), lon: Number(lon) };
  const street = streetOf(address);
  const town = TOWNS.map((kind) => address[kind]).find(Boolean);
  const parts = [street, town, regionOf(address)].filter(Boolean);
  // A town is its own address, and a country has nothing after it.
  const title = name || street || display_name?.split(",")[0];
  if (!title || !Number.isFinite(point.lat) || !Number.isFinite(point.lon))
    return null;
  return { name: title, address: parts.join(", ") || title, point };
}

/** The places found, each once: a long street comes back in many pieces. */
export function asMatches(found: Found[]): Match[] {
  const matches = new Map<string, Match>();
  for (const one of found) {
    const match = asMatch(one);
    if (!match) continue;
    const key = `${match.name}\n${match.address}`;
    if (!matches.has(key)) matches.set(key, match);
  }
  return [...matches.values()];
}
