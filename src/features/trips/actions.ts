"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getSpace } from "@/features/spaces/queries";
import { db, unwrap, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  day,
  id,
  ok,
  parseForm,
  text,
} from "@/lib/forms";
import { routes } from "@/lib/routes";

const trip = z
  .object({
    name: text(80),
    destination: blankable(text(120)),
    start_date: day,
    end_date: day,
    notes: blankable(text(2000)),
  })
  .refine((value) => value.end_date >= value.start_date, {
    path: ["end_date"],
    message: "The trip can't end before it starts",
  });

export async function createTrip(
  spaceKey: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(trip, formData);
  if ("failure" in parsed) return parsed.failure;
  const space = await getSpace(spaceKey);
  const created = unwrapRow(
    await db(spaceKey)
      .from("trips")
      .insert({ ...parsed.data, space_id: space.id })
      .select("id")
      .single(),
  );
  redirect(routes.trip(spaceKey, created.id));
}

export async function updateTrip(
  spaceKey: string,
  tripId: string,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(trip, formData);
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
