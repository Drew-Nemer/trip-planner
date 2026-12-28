import "server-only";
import { cache } from "react";
import type { Stop } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { inOrder } from "./route";

/** A trip's stops in travel order, shared by the trip header and the plan. */
export const listStops = cache(
  async (spaceKey: string, tripId: string): Promise<Stop[]> =>
    inOrder(
      unwrap(
        await db(spaceKey).from("stops").select("*").eq("trip_id", tripId),
      ),
    ),
);
