"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { keepCopy } from "@/features/copies/keep";
import { db, unwrap } from "@/lib/db";
import {
  type ActionResult,
  day,
  deletedMeanwhile,
  type Failure,
  id,
  parseForm,
} from "@/lib/forms";
import { routes } from "@/lib/routes";
import { tripForm } from "./create";
import { countLeftOut } from "./left-out";

/** Also says how many plans the new days leave outside the trip. */
export async function updateTrip(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult | { ok: true; leftOut: number }> {
  const parsed = parseForm(tripForm, formData);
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

/**
 * Deletes a trip. A copy is kept first, so the list can offer Undo. Without
 * one there would be no way back, so then the trip stays.
 */
export async function deleteTrip(
  spaceKey: string,
  tripId: string,
): Promise<Failure> {
  if (!(await keepCopy(spaceKey, "before deleting a trip"))) {
    return {
      ok: false,
      error:
        "No safety copy could be made, so the trip is still here. Try again in a moment.",
    };
  }
  unwrap(await db(spaceKey).from("trips").delete().eq("id", id.parse(tripId)));
  redirect(routes.deleted(spaceKey, tripId));
}
