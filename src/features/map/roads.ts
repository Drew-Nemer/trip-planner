import "server-only";
import { cache } from "react";
import { MOST_AT_ONCE, pause, toPoint } from "@/features/travel/locate-trip";
import { drive } from "@/features/travel/services";
import { db, unwrap } from "@/lib/db";
import type { RoadsAnswer } from "./roads-answer";
import { roadKeys, type Way } from "./track";

/** The shapes of the roads looked up so far, by `legKey`. */
export const listRoads = cache(
  async (spaceKey: string): Promise<Map<string, string>> => {
    const legs = unwrap(
      await db(spaceKey)
        .from("travel_legs")
        .select("origin, destination, path")
        .not("path", "is", null),
    );
    return new Map(
      legs.flatMap(({ origin, destination, path }) =>
        path ? [[`${origin}>${destination}`, path] as const] : [],
      ),
    );
  },
);

/**
 * Looks up the shapes of a few roads and keeps them. A drive that is known
 * keeps its minutes, so nobody's time to leave changes by looking at the map.
 * `failed` are the ones with no road, or no answer.
 */
export async function fetchRoads(
  spaceKey: string,
  spaceId: string,
  ways: Way[],
): Promise<RoadsAnswer> {
  const legs = db(spaceKey).from("travel_legs");
  const found: Record<string, string> = {};
  const failed: string[] = [];
  for (const [index, way] of ways.slice(0, MOST_AT_ONCE).entries()) {
    if (index > 0) await pause();
    const [key] = roadKeys(way);
    const [origin, destination] = key.split(">");
    const road = await drive(toPoint(origin), toPoint(destination)).catch(
      () => null,
    );
    if (!road?.path) {
      failed.push(key);
      continue;
    }
    found[key] = road.path;
    const known = unwrap(
      await legs
        .update({ path: road.path })
        .eq("origin", origin)
        .eq("destination", destination)
        .select("origin"),
    );
    if (known.length > 0) continue;
    unwrap(
      await legs.upsert(
        { origin, destination, ...road, space_id: spaceId },
        { ignoreDuplicates: true },
      ),
    );
  }
  return { found, failed };
}
