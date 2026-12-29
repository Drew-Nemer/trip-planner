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
  // It may be reached from another plan now, and so may the one after it.
  if (moved) after(() => locateTrip(spaceKey, moved.trip_id));
  refresh();
  return moved !== undefined;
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
