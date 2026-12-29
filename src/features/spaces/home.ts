import type { Space } from "@/lib/database.types";

type Home = Pick<Space, "home" | "home_lat" | "home_lon" | "home_located_as">;

/** Home as a point on the map, once the address typed has been found. */
export function homePoint(space: Home): { lat: number; lon: number } | null {
  // Loose on purpose: a database that has no home columns yet leaves them out,
  // and that must read as "no home" rather than break every page of a trip.
  if (space.home == null || space.home !== space.home_located_as) return null;
  return space.home_lat == null || space.home_lon == null
    ? null
    : { lat: space.home_lat, lon: space.home_lon };
}

/** Home as the days of a trip need it: its address, and its point if found. */
export const homeOf = (
  space: Home,
): { home: string | null; point: { lat: number; lon: number } | null } => ({
  home: space.home ?? null,
  point: homePoint(space),
});

/** True when the address was looked up and the map had nothing for it. */
export function homeNotFound(space: Home): boolean {
  return (
    space.home != null &&
    space.home === space.home_located_as &&
    homePoint(space) === null
  );
}
