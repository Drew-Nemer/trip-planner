import "server-only";
import type { Point } from "./distance";
import { asMatches, type Match } from "./match";
import { getJson } from "./services";

// Photon searches the same OpenStreetMap places as Nominatim, and may be
// asked while somebody types. Its public server is run by komoot, is free
// for reasonable use, and promises no uptime: https://github.com/komoot/photon

const SERVER = "https://photon.komoot.io";
/** More than are shown, because some have no name. */
const ASKED = "15";

type Feature = {
  geometry: { coordinates: [lon: number, lat: number] };
  properties: Partial<
    Record<
      | "name"
      | "street"
      | "housenumber"
      | "city"
      | "district"
      | "locality"
      | "state"
      | "country"
      | "countrycode",
      string
    >
  >;
};

/** The places in an answer that have a name of their own. */
export function readFeatures(answer: unknown): Match[] {
  const { features = [] } = answer as { features?: Feature[] };
  return asMatches(
    features
      .filter(({ properties }) => properties.name)
      .map(({ geometry, properties: said }) => ({
        lat: String(geometry.coordinates[1]),
        lon: String(geometry.coordinates[0]),
        name: said.name,
        address: Object.fromEntries(
          Object.entries({
            road: said.street,
            house_number: said.housenumber,
            city: said.city ?? said.district ?? said.locality,
            state: said.state,
            country: said.country,
            country_code: said.countrycode?.toLowerCase(),
          }).filter((part): part is [string, string] => Boolean(part[1])),
        ),
      })),
  );
}

const ask = async (path: string, asks: [string, string][]) =>
  readFeatures(
    await getJson(new URL(`${path}?${new URLSearchParams(asks)}`, SERVER)),
  );

/** Places with any of these `key:value` tags, the nearest first. */
export const placesNear = (
  tags: string[],
  { lat, lon }: Point,
  km: number,
): Promise<Match[]> =>
  ask("/reverse", [
    ["lat", String(lat)],
    ["lon", String(lon)],
    ["radius", String(km)],
    ["limit", ASKED],
    ["lang", "en"],
    ...tags.map((tag): [string, string] => ["osm_tag", tag]),
  ]);

/** Places by their name, the ones around a point first. */
export const search = (name: string, { lat, lon }: Point): Promise<Match[]> =>
  ask("/api", [
    ["q", name],
    ["lat", String(lat)],
    ["lon", String(lon)],
    ["limit", ASKED],
    ["lang", "en"],
  ]);
