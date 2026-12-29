"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { ACTIVITY_CATEGORY_VALUES } from "@/features/itinerary/categories";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { day, text, time } from "@/lib/forms";
import { fillIn, sameBooking } from "./again";

const plan = z.object({
  title: text(120),
  category: z.enum(ACTIVITY_CATEGORY_VALUES),
  day,
  start_time: time.nullable(),
  end_time: time.nullable(),
  end_day: day.nullable(),
  location: text(300).nullable(),
  confirmation: text(80).nullable(),
  phone: text(40).nullable(),
  url: z.url().max(500).nullable(),
  entry: text(120).nullable(),
  entry_ready: z.boolean(),
  notes: text(2000).nullable(),
  cancel_day: day.nullable(),
  cancel_time: time.nullable(),
});

/**
 * Saves the plans read from a confirmation, as booked. A plan that is
 * already there is filled in rather than added a second time, and keeps what
 * she typed, so pasting twice is harmless.
 * Returns the plans that are new, so they can be taken back.
 */
export async function addReadPlans(
  spaceKey: string,
  tripId: string,
  plans: unknown,
): Promise<{ added: string[] }> {
  const read = z.array(plan).min(1).max(8).parse(plans);
  const trip = await getTrip(spaceKey, tripId);
  const client = db(spaceKey);
  const existing = unwrap(
    await client
      .from("activities")
      .select(
        "id, title, category, day, start_time, end_time, end_day, location, confirmation, phone, url, entry, entry_ready, notes, cancel_day, cancel_time",
      )
      .eq("trip_id", trip.id)
      .not("confirmation", "is", null),
  );
  const added: string[] = [];
  for (const found of read) {
    const already = existing.find((other) => sameBooking(other, found));
    if (already) {
      unwrap(
        await client
          .from("activities")
          .update(fillIn(already, found))
          .eq("id", already.id),
      );
    } else {
      const { id } = unwrapRow(
        await client
          .from("activities")
          .insert({
            ...found,
            status: "booked",
            trip_id: trip.id,
            space_id: trip.space_id,
          })
          .select("id")
          .single(),
      );
      added.push(id);
    }
  }
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
  return { added };
}
