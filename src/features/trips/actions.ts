"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { db, unwrap } from "@/lib/db";
import { type ActionResult, id, ok, parseForm } from "@/lib/forms";
import { routes } from "@/lib/routes";
import { tripForm } from "./create";

export async function updateTrip(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(tripForm, formData);
  if ("failure" in parsed) return parsed.failure;
  unwrap(
    await db(spaceKey)
      .from("trips")
      .update(parsed.data)
      .eq("id", id.parse(tripId)),
  );
  refresh();
  return ok;
}

export async function deleteTrip(spaceKey: string, tripId: string) {
  unwrap(await db(spaceKey).from("trips").delete().eq("id", id.parse(tripId)));
  redirect(routes.space(spaceKey));
}
