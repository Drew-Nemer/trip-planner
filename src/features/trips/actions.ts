"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { keepCopy } from "@/features/copies/keep";
import { db, unwrap } from "@/lib/db";
import {
  type ActionResult,
  deletedMeanwhile,
  id,
  ok,
  parseForm,
} from "@/lib/forms";
import { routes } from "@/lib/routes";
import { tripForm } from "./create";

export async function updateTrip(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(tripForm, formData);
  if ("failure" in parsed) return parsed.failure;
  if (!parsed.changes) return ok;
  const kept = unwrap(
    await db(spaceKey)
      .from("trips")
      .update(parsed.changes)
      .eq("id", id.parse(tripId))
      .select("id"),
  );
  if (kept.length === 0) return deletedMeanwhile("trip");
  refresh();
  return ok;
}

/** Deletes a trip. A copy is kept first, so the list can offer Undo. */
export async function deleteTrip(spaceKey: string, tripId: string) {
  const kept = await keepCopy(spaceKey, "before deleting a trip");
  unwrap(await db(spaceKey).from("trips").delete().eq("id", id.parse(tripId)));
  redirect(kept ? routes.deleted(spaceKey, tripId) : routes.space(spaceKey));
}
