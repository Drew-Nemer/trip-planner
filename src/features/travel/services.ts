import "server-only";

// The two outside services travel time relies on, behind two functions so
// either can be swapped for another provider without touching the rest.
// Both are free, run on donated servers, and ask for at most one request a
// second from a client that says who it is. Everything they return is kept
// in the database, so each address and each drive is asked for once.

export type Point = { lat: number; lon: number };

const headers = {
  "User-Agent": process.env.APP_USER_AGENT ?? "Tripkit/1.0 (trip planner)",
};

async function getJson(url: URL): Promise<unknown> {
  const response = await fetch(url, {
    headers,
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (!response.ok)
    throw new Error(`${url.hostname} answered ${response.status}`);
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

/**
 * The drive between two points, from the OpenStreetMap routing service run
 * by FOSSGIS. Road speeds only: it knows nothing of traffic. Returns null
 * when there is no road between them.
 */
export async function drive(
  from: Point,
  to: Point,
): Promise<{ minutes: number; meters: number } | null> {
  const url = new URL(
    `https://routing.openstreetmap.de/routed-car/route/v1/driving/${from.lon},${from.lat};${to.lon},${to.lat}`,
  );
  url.search = "overview=false";
  const result = (await getJson(url)) as {
    code: string;
    routes?: { duration: number; distance: number }[];
  };
  const route = result.code === "Ok" ? result.routes?.[0] : undefined;
  if (!route) return null;
  return {
    minutes: Math.round(route.duration / 60),
    meters: Math.round(route.distance),
  };
}
