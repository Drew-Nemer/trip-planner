import "server-only";
import { cache } from "react";
import { homeOf } from "@/features/spaces/home";
import { getSpace } from "@/features/spaces/queries";
import { fillPlaces } from "@/features/travel/base";
import type { Activity } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";

/**
 * What is on the days of a trip. Ideas on the shelf are in `listShelf`. A
 * plan that goes to where they are staying comes with that address.
 */
export async function listActivities(
  spaceKey: string,
  tripId: string,
): Promise<Activity[]> {
  const [plans, space] = await Promise.all([
    db(spaceKey)
      .from("activities")
      .select("*")
      .eq("trip_id", tripId)
      .eq("on_shelf", false)
      .order("day")
      .order("start_time", { nullsFirst: false })
      .then(unwrap),
    getSpace(spaceKey),
  ]);
  return fillPlaces(plans, homeOf(space));
}

/** How many ideas wait without a day. */
export const countShelf = cache(
  async (spaceKey: string, tripId: string): Promise<number> =>
    unwrap(
      await db(spaceKey)
        .from("activities")
        .select("id")
        .eq("trip_id", tripId)
        .eq("on_shelf", true),
    ).length,
);

/** The ideas that wait above the days, in the order they came up. */
export async function listShelf(
  spaceKey: string,
  tripId: string,
): Promise<Activity[]> {
  return unwrap(
    await db(spaceKey)
      .from("activities")
      .select("*")
      .eq("trip_id", tripId)
      .eq("on_shelf", true)
      .order("created_at"),
  );
}
