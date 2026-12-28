"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { TravelMode } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { id } from "@/lib/forms";
import { locateTrip } from "./locate-trip";
import { TRAVEL_MODE_VALUES } from "./modes";

/** Sets how the travellers usually get around on a trip. */
export async function setTripTravelMode(
  spaceKey: string,
  tripId: string,
  mode: TravelMode,
) {
  unwrap(
    await db(spaceKey)
      .from("trips")
      .update({ travel_mode: z.enum(TRAVEL_MODE_VALUES).parse(mode) })
      .eq("id", id.parse(tripId)),
  );
  // Going by road again means there are drives to measure.
  after(() => locateTrip(spaceKey, tripId));
  refresh();
}
