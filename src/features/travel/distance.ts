/** What the map alone says about how far apart two places are. */
export type Point = { lat: number; lon: number };

const EARTH_KM = 6371;
const WALK_KM_PER_HOUR = 4.5;
/** Streets are longer than the straight line between two places. */
export const WALK_DETOUR = 1.25;
/** And roads are longer still. */
export const DETOUR = 1.4;
/** Farther than this on foot is more likely a wrong pin, or not a walk. */
const LONGEST_WALK_KM = 6;

/** The straight line between two points on the map, in kilometres. */
export function kilometres(a: Point, b: Point): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const lat = rad(b.lat - a.lat);
  const lon = rad(b.lon - a.lon);
  const h =
    Math.sin(lat / 2) ** 2 +
    Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(lon / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.sqrt(h));
}

/** Minutes on foot, guessed from the distance. Null when it is no walk. */
export function guessWalk(a: Point, b: Point): number | null {
  const km = kilometres(a, b);
  return km > LONGEST_WALK_KM
    ? null
    : Math.round(((km * WALK_DETOUR) / WALK_KM_PER_HOUR) * 60);
}
