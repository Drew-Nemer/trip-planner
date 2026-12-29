"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import type { Stop } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import {
  type ActionResult,
  day,
  deletedMeanwhile,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";

const stop = z.object({ place: text(120), arrive_on: day });

/**
 * Stretches the trip to take in a stop's arrival day, so adding "Paris, from
 * the 12th" to a trip that ended on the 10th just makes the trip longer.
 */
async function stretchTrip(spaceKey: string, tripId: string, arriveOn: string) {
  const trip = await getTrip(spaceKey, tripId);
  if (arriveOn >= trip.start_date && arriveOn <= trip.end_date) return;
  unwrap(
    await db(spaceKey)
      .from("trips")
      .update({
        start_date: arriveOn < trip.start_date ? arriveOn : trip.start_date,
        end_date: arriveOn > trip.end_date ? arriveOn : trip.end_date,
      })
      .eq("id", trip.id),
  );
}

export async function addStop(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(stop, formData);
  if ("failure" in parsed) return parsed.failure;
  const trip = await getTrip(spaceKey, tripId);
  unwrap(
    await db(spaceKey)
      .from("stops")
      .insert({ ...parsed.data, trip_id: trip.id, space_id: trip.space_id }),
  );
  await stretchTrip(spaceKey, trip.id, parsed.data.arrive_on);
  // Plans are looked up by name in their stop's town, so a new stop moves them.
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
  return ok;
}

export async function updateStop(
  spaceKey: string,
  stopId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(stop, formData);
  if ("failure" in parsed) return parsed.failure;
  if (!parsed.changes) return ok;
  const [saved] = unwrap(
    await db(spaceKey)
      .from("stops")
      .update(parsed.changes)
      .eq("id", id.parse(stopId))
      .select("trip_id"),
  );
  if (!saved) return deletedMeanwhile("stop");
  await stretchTrip(spaceKey, saved.trip_id, parsed.data.arrive_on);
  after(() => locateTrip(spaceKey, saved.trip_id));
  refresh();
  return ok;
}

/** Hands back what it removed, so `restoreStop` can undo it. */
export async function deleteStop(
  spaceKey: string,
  stopId: string,
): Promise<Stop | null> {
  const [removed] = unwrap(
    await db(spaceKey)
      .from("stops")
      .delete()
      .eq("id", id.parse(stopId))
      .select(),
  );
  refresh();
  return removed ?? null;
}

/** Undo: the stop comes back as it was. */
export async function restoreStop(spaceKey: string, removed: Stop | null) {
  if (!removed) return;
  const trip = await getTrip(spaceKey, id.parse(removed.trip_id));
  unwrap(
    await db(spaceKey)
      .from("stops")
      .upsert({
        ...stop.parse(removed),
        id: id.parse(removed.id),
        trip_id: trip.id,
        space_id: trip.space_id,
      }),
  );
  refresh();
}
