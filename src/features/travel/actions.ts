"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { Activity, TravelMode } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { id } from "@/lib/forms";
import { locateTrip } from "./locate-trip";
import { TRAVEL_MODE_VALUES } from "./modes";
import { getGround } from "./queries";
import { departsBy } from "./spare";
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

/**
 * Puts the way back to where they are staying in the day right after a plan,
 * or the way home. Returns the new plan's id, so it can be taken back, or
 * null when there is nowhere to go back to.
 */
export async function addWayBack(
  spaceKey: string,
  planId: string,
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
  const [added] = unwrap(
    await client
      .from("activities")
      .insert({
        title:
          `Back ${back.to.kind === "home" ? "" : "to "}${back.to.name}`.slice(
            0,
            120,
          ),
        category: "travel",
        status: "planned",
        day: plan.day,
        place_at: rightAfter(plan),
        goes_to: back.to.kind,
        travel_mode: plan.travel_mode && !departsBy(plan) ? back.mode : null,
        goers: plan.goers,
        trip_id,
        space_id,
      })
      .select("id"),
  );
  after(() => locateTrip(spaceKey, trip_id));
  refresh();
  return added.id;
}
