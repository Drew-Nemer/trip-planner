"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { ACTIVITY_STATUS_VALUES } from "@/features/itinerary/categories";
import { locateTrip } from "@/features/travel/locate-trip";
import { db, unwrap } from "@/lib/db";
import { blankable, id, text } from "@/lib/forms";

const booking = z.object({
  status: z.enum(ACTIVITY_STATUS_VALUES),
  confirmation: blankable(text(80)),
});

/** What of a plan makes it a booking. */
export type BookingState = {
  status: string;
  confirmation: string | null;
};

/** Says that a plan is booked and under which number, or takes that back. */
export async function saveBooking(
  spaceKey: string,
  planId: string,
  { status, confirmation }: BookingState,
) {
  const [saved] = unwrap(
    await db(spaceKey)
      .from("activities")
      .update(booking.parse({ status, confirmation: confirmation ?? "" }))
      .eq("id", id.parse(planId))
      .select("trip_id"),
  );
  // The database forgets the reminders of a plan that changed. This writes
  // them again.
  if (saved) after(() => locateTrip(spaceKey, saved.trip_id));
  refresh();
}
