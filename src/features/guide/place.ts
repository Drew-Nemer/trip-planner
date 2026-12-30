import { routes } from "@/lib/routes";
import type { Area } from "./guides";

/** Where someone is in the app, read from the address. */
export type Place = {
  spaceKey: string;
  /** The open trip, or null on the household's own page. */
  tripId: string | null;
  /** The area on screen, or null where there is none (the dressing screen). */
  area: Area | null;
};

const AREA_PATHS: Record<Area, (spaceKey: string, tripId: string) => string> = {
  trip: routes.board,
  plan: routes.trip,
  calendar: routes.schedule,
  outfits: routes.outfits,
  packing: routes.packing,
  todos: routes.todos,
  bookings: routes.bookings,
  summary: routes.summary,
  map: routes.map,
  // The same page as "trip", which comes first and so names it in `placeOf`.
  path: routes.board,
};

/** The address of an area of a trip. */
export const areaHref = (area: Area, spaceKey: string, tripId: string) =>
  AREA_PATHS[area](spaceKey, tripId);

/**
 * Where a step finds the controls it points at. On a computer Outfits opens
 * on the stage, and what the steps name is on the shelves. The path opens on
 * one day during a trip, and the steps begin with all of it.
 */
export const stepHref = (area: Area, spaceKey: string, tripId: string) =>
  `${areaHref(area, spaceKey, tripId)}${area === "outfits" || area === "path" ? "?days=all" : ""}`;

/**
 * Whether someone standing in `at` can follow a step for `area` right there.
 * "trip" is any look at the trip, so nobody is moved off the one they chose.
 * "path" is only the path.
 */
export const isIn = (area: Area, at: Area | null) =>
  at === area ||
  (area === "trip" &&
    (at === "plan" ||
      at === "calendar" ||
      at === "bookings" ||
      at === "summary" ||
      at === "map")) ||
  (area === "path" && at === "trip");

/** Reads a path such as "/s/<key>/t/<trip>/packing". Null outside a household. */
export function placeOf(pathname: string): Place | null {
  const match = /^\/s\/([^/]+)(?:\/t\/([^/]+))?/.exec(pathname);
  if (!match) return null;
  const [, spaceKey, tripId = null] = match;
  const area =
    tripId === null
      ? null
      : ((Object.keys(AREA_PATHS) as Area[]).find(
          (name) => areaHref(name, spaceKey, tripId) === pathname,
        ) ?? null);
  return { spaceKey, tripId, area };
}
