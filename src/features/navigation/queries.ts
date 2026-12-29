import "server-only";
import { cache } from "react";
import { countShelf } from "@/features/itinerary/queries";
import { petsInUse } from "@/features/pets/queries";
import { db, unwrap } from "@/lib/db";
import type { MenuProps } from "./trip-menus";

export type TripLink = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
};

/** Just enough of each trip to list it in a menu, soonest first. */
export const listTripLinks = cache(
  async (spaceKey: string): Promise<TripLink[]> =>
    unwrap(
      await db(spaceKey)
        .from("trips")
        .select("id, name, start_date, end_date")
        .order("start_date"),
    ),
);

/** What the menu behind a trip's title needs to know. */
export async function tripMenu(
  spaceKey: string,
  tripId: string,
): Promise<MenuProps> {
  const [trips, hasPets, ideas] = await Promise.all([
    listTripLinks(spaceKey),
    petsInUse(spaceKey),
    countShelf(spaceKey, tripId),
  ]);
  return { spaceKey, tripId, trips, hasPets, ideas };
}
