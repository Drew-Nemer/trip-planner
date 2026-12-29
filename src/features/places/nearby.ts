import "server-only";
import { cacheLife } from "next/cache";
import { kilometres, type Point } from "@/features/travel/distance";
import type { Match } from "@/features/travel/match";
import { placesNear, search } from "@/features/travel/photon";
import { placeKindOf } from "./kinds";

/** Beyond this a place with the right name is another one. */
const SAME_AREA_KM = 60;

/**
 * About a kilometre, so that the map service is told the neighbourhood and
 * never the hotel, and one answer does for everything around it.
 */
export const roughly = ({ lat, lon }: Point): Point => ({
  lat: Math.round(lat * 100) / 100,
  lon: Math.round(lon * 100) / 100,
});

/** Places of a kind around a point, which is only roughly where they are. */
export async function ofKind(key: string, near: Point): Promise<Match[]> {
  "use cache";
  cacheLife("weeks");
  const kind = placeKindOf(key);
  if (!kind) return [];
  const found = await placesNear(kind.tags, near, kind.km);
  if (found.length > 0 || !kind.orNamed) return found;
  const named = await search(kind.orNamed, near);
  return named.filter(({ point }) => kilometres(point, near) <= kind.km);
}

/** Places that may have a name, the nearest and best known first. */
export async function byName(name: string, near: Point): Promise<Match[]> {
  "use cache";
  cacheLife("weeks");
  const found = await search(name, near);
  return found.filter(({ point }) => kilometres(point, near) <= SAME_AREA_KM);
}
