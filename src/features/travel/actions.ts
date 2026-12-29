"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { Activity, TravelMode } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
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

/** The parts of getting to a plan that can be picked. Null lets the app say. */
export type GettingThereChange = Partial<
  Pick<Activity, "travel_mode" | "travel_minutes" | "spare_minutes">
> & { leave_at?: null };

const gettingThere: z.ZodType<GettingThereChange> = z
  .strictObject({
    travel_mode: z.enum(TRAVEL_MODE_VALUES).nullable(),
    travel_minutes: z.number().int().min(0).max(1440).nullable(),
    spare_minutes: z.number().int().min(0).max(720).nullable(),
    leave_at: z.null(),
  })
  .partial();

/**
 * Changes how one plan is reached. Only what was picked changes: a time that
 * was locked in stays when the way of going there is another.
 */
export async function setGettingThere(
  spaceKey: string,
  activityId: string,
  change: GettingThereChange,
) {
  const plan = unwrapRow(
    await db(spaceKey)
      .from("activities")
      .update(gettingThere.parse(change))
      .eq("id", id.parse(activityId))
      .select("trip_id")
      .single(),
  );
  // Another way there can call for a drive that was never measured, and the
  // reminders go by the new time to leave.
  after(() => locateTrip(spaceKey, plan.trip_id));
  refresh();
}
