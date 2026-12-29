"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { keepCopy } from "@/features/copies/keep";
import { tripHome } from "@/features/navigation/trip-home";
import { getSpace } from "@/features/spaces/queries";
import { daysBetween } from "@/lib/dates";
import { db, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  day,
  deletedMeanwhile,
  id,
  parseForm,
  text,
} from "@/lib/forms";
import { routes } from "@/lib/routes";
import { countLeftOut } from "./left-out";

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
  redirect(await tripHome(spaceKey, { ...parsed.data, id: created.id }));
}

/** Also says how many plans the new days leave outside the trip. */
export async function updateTrip(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult | { ok: true; leftOut: number }> {
  const parsed = parseForm(trip, formData);
  if ("failure" in parsed) return parsed.failure;
  if (!parsed.changes) return { ok: true, leftOut: 0 };
  const trips = () => db(spaceKey).from("trips");
  const days = "id, start_date, end_date";
  const [before] = unwrap(
    await trips().select(days).eq("id", id.parse(tripId)),
  );
  if (!before) return deletedMeanwhile("trip");
  const [after] = unwrap(
    await trips().update(parsed.changes).eq("id", before.id).select(days),
  );
  if (!after) return deletedMeanwhile("trip");
  const plans = unwrap(
    await db(spaceKey)
      .from("activities")
      .select("day")
      .eq("trip_id", before.id),
  );
  refresh();
  return { ok: true, leftOut: countLeftOut(plans, before, after) };
}

const dates = z.object({ start_date: day, end_date: day });

/** Undo: gives a trip its earlier days back. */
export async function restoreTripDates(
  spaceKey: string,
  tripId: string,
  earlier: z.infer<typeof dates>,
) {
  const kept = unwrap(
    await db(spaceKey)
      .from("trips")
      .update(dates.parse(earlier))
      .eq("id", id.parse(tripId))
      .select("id"),
  );
  if (kept.length === 0) return deletedMeanwhile("trip");
  refresh();
}

/** Deletes a trip. A copy is kept first, so the list can offer Undo. */
export async function deleteTrip(spaceKey: string, tripId: string) {
  const kept = await keepCopy(spaceKey, "before deleting a trip");
  unwrap(await db(spaceKey).from("trips").delete().eq("id", id.parse(tripId)));
  redirect(kept ? routes.deleted(spaceKey, tripId) : routes.space(spaceKey));
}
