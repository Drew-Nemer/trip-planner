"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import { db, unwrap } from "@/lib/db";
import { day, id, time } from "@/lib/forms";
import type { PlanSlot } from "./slots";

const slot: z.ZodType<PlanSlot> = z.object({
  day,
  start_time: time.nullable(),
  end_time: time.nullable(),
  leave_at: time.nullable(),
});

/** Gives one plan other times if it still has the old ones. Its trip, or null. */
async function retime(
  spaceKey: string,
  planId: string,
  from: PlanSlot,
  to: PlanSlot,
): Promise<string | null> {
  const was = slot.parse(from);
  let change = db(spaceKey)
    .from("activities")
    .update(slot.parse(to))
    .eq("id", id.parse(planId))
    .eq("day", was.day);
  for (const field of ["start_time", "end_time", "leave_at"] as const) {
    const value = was[field];
    change = value === null ? change.is(field, null) : change.eq(field, value);
  }
  const [moved] = unwrap(await change.select("trip_id"));
  return moved?.trip_id ?? null;
}

/**
 * Gives a plan other times, as long as it still has the ones the suggestion
 * was made for. Returns false, and changes nothing, when somebody has moved
 * it since. Undo is the same call with the two the other way round.
 */
export async function setPlanTimes(
  spaceKey: string,
  planId: string,
  from: PlanSlot,
  to: PlanSlot,
): Promise<boolean> {
  const tripId = await retime(spaceKey, planId, from, to);
  // It may be reached from another plan now, and so may the one after it.
  if (tripId) after(() => locateTrip(spaceKey, tripId));
  refresh();
  return tripId !== null;
}

/** The most plans that move together: more than a day ever holds. */
const MOST_AT_ONCE = 60;

/**
 * The same for several plans at once, such as the rest of a day that runs
 * late. Returns the ids of those that moved: one that somebody has changed
 * since stays as they left it.
 */
export async function setTimesTogether(
  spaceKey: string,
  changes: { id: string; from: PlanSlot; to: PlanSlot }[],
): Promise<string[]> {
  const all = z
    .array(z.object({ id, from: slot, to: slot }))
    .min(1)
    .max(MOST_AT_ONCE)
    .parse(changes);
  const trips = await Promise.all(
    all.map((one) => retime(spaceKey, one.id, one.from, one.to)),
  );
  const tripId = trips.find((found) => found !== null);
  if (tripId) after(() => locateTrip(spaceKey, tripId));
  refresh();
  return all.filter((_, index) => trips[index]).map((one) => one.id);
}

/** Remembers that problems are fine as they are, or brings them back. */
export async function setCheckQuiet(
  spaceKey: string,
  tripId: string,
  checkKeys: string | string[],
  quiet: boolean,
) {
  const keys = z
    .array(z.string().min(1).max(200))
    .min(1)
    .max(200)
    .parse([checkKeys].flat());
  const trip = await getTrip(spaceKey, id.parse(tripId));
  const table = db(spaceKey).from("quiet_checks");
  if (z.boolean().parse(quiet)) {
    unwrap(
      await table.upsert(
        keys.map((key) => ({ trip_id: trip.id, space_id: trip.space_id, key })),
        { onConflict: "trip_id,key", ignoreDuplicates: true },
      ),
    );
  } else {
    unwrap(await table.delete().eq("trip_id", trip.id).in("key", keys));
  }
  refresh();
}
