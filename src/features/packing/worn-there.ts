import "server-only";
import { cache } from "react";
import { listActivities } from "@/features/itinerary/queries";
import { getOutfitLinks } from "@/features/outfits/queries";
import { getTrip } from "@/features/trips/queries";
import { legOf } from "./leg";
import { wornThere } from "./wearing";

/**
 * The things they have on when they leave, by their ids: see `wornThere`. None
 * once they pack to go home.
 */
export const listWearing = cache(
  async (spaceKey: string, tripId: string): Promise<ReadonlySet<string>> => {
    const [trip, plans, looks] = await Promise.all([
      getTrip(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      getOutfitLinks(spaceKey, tripId),
    ]);
    const isOut = legOf(trip) === "out";
    return new Set(isOut ? wornThere(trip, plans, looks) : []);
  },
);
