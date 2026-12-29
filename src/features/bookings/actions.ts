"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { ACTIVITY_STATUS_VALUES } from "@/features/itinerary/categories";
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
  unwrap(
    await db(spaceKey)
      .from("activities")
      .update(booking.parse({ status, confirmation: confirmation ?? "" }))
      .eq("id", id.parse(planId)),
  );
  refresh();
}
