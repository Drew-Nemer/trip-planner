import "server-only";
import type { TravelLeg } from "@/lib/database.types";
import { asMatches, type Found, type Match } from "./match";

// The two outside services travel time relies on, behind these functions so
// either can be swapped for another provider without touching the rest.
// Both are free, run on donated servers, and ask for at most one request a
// second from a client that says who it is. The points and drives they return
// are kept in the database, so each of those is asked for once.

export type Point = { lat: number; lon: number };

const headers = {
  "User-Agent": process.env.APP_USER_AGENT ?? "Tripkit/1.0 (trip planner)",
};

/** The service is up, but would not take this one question. */
export class NotTaken extends Error {}

/** Throws for any answer but a good one, and the one kind named in `alsoRead`. */
export async function getJson(url: URL, alsoRead?: 400): Promise<unknown> {
  const response = await fetch(url, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok && response.status !== alsoRead) {
    const said = `${url.hostname} answered ${response.status}`;
    throw response.status === 400 ? new NotTaken(said) : new Error(said);
  }
  return response.json();
}

/**
 * Finds an address or a named place on the map with OpenStreetMap's
 * Nominatim. Returns null when it finds nothing, and throws when it could
 * not be asked, so the two are never confused.
 */
export async function locate(query: string): Promise<Point | null> {
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q: query,
    format: "jsonv2",
    limit: "1",
  }).toString();
  const results = (await getJson(url)) as { lat: string; lon: string }[];
  const lat = Number(results[0]?.lat);
  const lon = Number(results[0]?.lon);
  return Number.isFinite(lat) && Number.isFinite(lon) ? { lat, lon } : null;
}

/** About 50 km around a point, for finding what is close to it first. */
const AROUND = 0.5;

/**
 * Up to four places that fit what was typed, the ones close to `near` first.
 * Ask only once somebody has finished typing: the service forbids asking on
 * every letter. Throws when it could not be asked.
 */
export async function matches(query: string, near?: Point): Promise<Match[]> {
  const q = query.trim();
  if (!q) return [];
  const url = new URL("https://nominatim.openstreetmap.org/search");
  url.search = new URLSearchParams({
    q,
    format: "jsonv2",
    addressdetails: "1",
    limit: "4",
    "accept-language": "en",
    ...(near && {
      viewbox: [
        near.lon - AROUND,
        near.lat - AROUND,
        near.lon + AROUND,
        near.lat + AROUND,
      ].join(),
    }),
  }).toString();
  return asMatches((await getJson(url)) as Found[]);
}

/** The longest road shape that is kept. None across a continent is longer. */
const LONGEST_PATH = 20_000;

/**
 * The drive between two points, from the OpenStreetMap routing service run
 * by FOSSGIS. Road speeds only: it knows nothing of traffic. `path` is the
 * shape of the road, as fine as it takes to draw all of it on one screen.
 * Returns null when there is no road between them, and throws when it could
 * not be asked, so the two are never confused.
 */
export async function drive(
  from: Point,
  to: Point,
): Promise<Pick<TravelLeg, "minutes" | "meters" | "path"> | null> {
  const url = new URL(
    `https://routing.openstreetmap.de/routed-car/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}`,
  );
  url.search = "overview=simplified&geometries=polyline";
  // "No road" comes as a 400 too, with the reason in it.
  const result = (await getJson(url, 400)) as {
    code: string;
    routes?: { duration: number; distance: number; geometry?: string }[];
  };
  if (result.code === "NoRoute" || result.code === "NoSegment") return null;
  const route = result.code === "Ok" ? result.routes?.[0] : undefined;
  if (!route) throw new NotTaken(`${url.hostname} would not take the points`);
  return {
    minutes: Math.round(route.duration / 60),
    meters: Math.round(route.distance),
    path:
      route.geometry && route.geometry.length <= LONGEST_PATH
        ? route.geometry
        : null,
  };
}
