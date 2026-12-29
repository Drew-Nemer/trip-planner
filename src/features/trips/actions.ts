"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { keepCopy } from "@/features/copies/keep";
import { getSpace } from "@/features/spaces/queries";
import { daysBetween } from "@/lib/dates";
import { db, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  day,
  id,
  parseForm,
  text,
} from "@/lib/forms";
import { routes } from "@/lib/routes";
import { countLeftOut } from "./left-out";
import { getTrip } from "./queries";

const trip = z
  .object({
    name: text(80),
    start_date: day,
    end_date: day,
    // Only on the edit form; a new trip starts with no notes and the usual 45
    // minutes.
    notes: blankable(text(2000)).optional(),
    get_ready_minutes: z.coerce.number().int().min(0).max(240).optional(),
  })
  .refine((value) => value.end_date >= value.start_date, {
    path: ["end_date"],
    message: "The trip can't end before it starts",
  })
  // Every day is drawn, so a slip in the year ("2037") would stall the app.
  .refine((value) => daysBetween(value.start_date, value.end_date) <= 366, {
    path: ["end_date"],
    message: "That is more than a year. Is the year right?",
  });

/** A new trip can name its first stop; more are added from the plan. */
const firstStop = z.object({ place: blankable(text(120)) });

export async function createTrip(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(trip, formData);
  if ("failure" in parsed) return parsed.failure;
  const stop = parseForm(firstStop, formData);
  if ("failure" in stop) return stop.failure;
  const space = await getSpace(spaceKey);
  const client = db(spaceKey);
  const created = unwrapRow(
    await client
      .from("trips")
      .insert({ ...parsed.data, space_id: space.id })
      .select("id")
      .single(),
  );
  if (stop.data.place) {
    unwrap(
      await client.from("stops").insert({
        place: stop.data.place,
        arrive_on: parsed.data.start_date,
        trip_id: created.id,
        space_id: space.id,
      }),
    );
  }
  redirect(routes.trip(spaceKey, created.id));
}

/** Also says how many plans the new days leave outside the trip. */
export async function updateTrip(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult | { ok: true; leftOut: number }> {
  const parsed = parseForm(trip, formData);
  if ("failure" in parsed) return parsed.failure;
  const before = await getTrip(spaceKey, tripId);
  const client = db(spaceKey);
  unwrap(await client.from("trips").update(parsed.data).eq("id", before.id));
  const plans = unwrap(
    await client.from("activities").select("day").eq("trip_id", before.id),
  );
  refresh();
  return { ok: true, leftOut: countLeftOut(plans, before, parsed.data) };
}

const dates = z.object({ start_date: day, end_date: day });

/** Undo: gives a trip its earlier days back. */
export async function restoreTripDates(
  spaceKey: string,
  tripId: string,
  earlier: z.infer<typeof dates>,
) {
  unwrap(
    await db(spaceKey)
      .from("trips")
      .update(dates.parse(earlier))
      .eq("id", id.parse(tripId)),
  );
  refresh();
}

/** Deletes a trip. A copy is kept first, so the list can offer Undo. */
export async function deleteTrip(spaceKey: string, tripId: string) {
  const kept = await keepCopy(spaceKey, "before deleting a trip");
  unwrap(await db(spaceKey).from("trips").delete().eq("id", id.parse(tripId)));
  redirect(kept ? routes.deleted(spaceKey, tripId) : routes.space(spaceKey));
}
