"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod";
import { asTripForm } from "@/features/first-look/place";
import { tripHome } from "@/features/navigation/trip-home";
import { getSpace } from "@/features/spaces/queries";
import { locateTrip } from "@/features/travel/locate-trip";
import { insertTrip } from "@/features/trips/create";
import { db, unwrap } from "@/lib/db";
import { type ActionResult, id } from "@/lib/forms";
import { routes } from "@/lib/routes";
import { rowsFor } from "./copy";
import { readOldTrip } from "./read";
import { type WhatCame, whatCame } from "./what-came";

/** What an old trip has to bring along, once it is tapped. */
export async function lookInto(
  spaceKey: string,
  tripId: string,
): Promise<WhatCame> {
  return whatCame(await readOldTrip(spaceKey, id.parse(tripId)));
}

const brought = z.object({
  trip: id,
  picked: z.array(id).max(3000),
  /** The id the new trip is saved under, made on the phone. */
  as: id,
});

/** Sent again, what arrived the first time is there already. */
const ONCE = { ignoreDuplicates: true };

/**
 * A new trip with what was picked from an old one: its things on the list and
 * none of them ticked. It opens on that list, or as any new trip does when
 * only places came along.
 */
export async function startFromOld(
  spaceKey: string,
  bringing: z.input<typeof brought>,
  formData: FormData,
): Promise<ActionResult> {
  const { trip: oldTrip, picked, as } = brought.parse(bringing);
  const [old, space] = await Promise.all([
    readOldTrip(spaceKey, oldTrip),
    getSpace(spaceKey),
  ]);
  const saved = await insertTrip(spaceKey, asTripForm(formData), as);
  if ("failure" in saved) return saved.failure;
  const trip = { ...saved.trip, space_id: space.id };
  const { bags, plans, things } = rowsFor(trip, old, new Set(picked));
  const client = db(spaceKey);
  if (bags.length > 0) {
    unwrap(await client.from("trip_bags").upsert(bags, ONCE));
  }
  if (plans.length > 0) {
    unwrap(await client.from("activities").upsert(plans, ONCE));
    after(() => locateTrip(spaceKey, trip.id));
  }
  if (things.length > 0) {
    unwrap(await client.from("packing_items").upsert(things, ONCE));
  }
  redirect(
    things.length > 0
      ? routes.packing(spaceKey, trip.id)
      : await tripHome(spaceKey, trip),
  );
}
