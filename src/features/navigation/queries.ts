import "server-only";
import { cache } from "react";
import { db, unwrap } from "@/lib/db";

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
