"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { insertOnce } from "@/features/itinerary/insert-plan";
import type { TravelMode } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { id } from "@/lib/forms";
import { locateTrip } from "./locate-trip";
import { TRAVEL_MODE_VALUES } from "./modes";
import { getGround } from "./queries";
import { departsBy } from "./spare";
import { wayBackTitle } from "./way-back-title";
import { rightAfter, wayBack } from "./ways";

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

/**
 * Puts the way back to where they are staying in the day right after a plan,
 * or the way home. Returns the new plan's id, so it can be taken back, or
 * null when there is nowhere to go back to.
 */
export async function addWayBack(
  spaceKey: string,
  planId: string,
  /** The id it gets, made on the phone: see `sendOnce`. */
  as?: string,
): Promise<string | null> {
  const client = db(spaceKey);
  const { trip_id, space_id } = unwrapRow(
    await client
      .from("activities")
      .select("trip_id, space_id")
      .eq("id", id.parse(planId))
      .single(),
  );
  const { ground, known } = await getGround(spaceKey, trip_id);
  const plan = ground.plans.find((each) => each.id === planId);
  const back = plan && wayBack(plan, ground, known);
  if (!plan || !back) return null;
  const added = await insertOnce(
    spaceKey,
    {
      title: wayBackTitle(plan, back.to).slice(0, 120),
      category: "travel",
      status: "planned",
      day: plan.day,
      place_at: rightAfter(plan),
      goes_to: back.to.kind,
      travel_mode: plan.travel_mode && !departsBy(plan) ? back.mode : null,
      goers: plan.goers,
      trip_id,
      space_id,
    },
    id.optional().parse(as) ?? null,
  );
  after(() => locateTrip(spaceKey, trip_id));
  refresh();
  return added;
}
