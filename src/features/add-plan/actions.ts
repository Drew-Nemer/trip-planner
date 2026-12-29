"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import {
  ACTIVITY_CATEGORY_VALUES,
  ACTIVITY_STATUS_VALUES,
} from "@/features/itinerary/categories";
import { type Inserted, insertPlan } from "@/features/itinerary/insert-plan";
import { readByAMeal } from "@/features/itinerary/loose-time";
import { addOutfit } from "@/features/outfits/actions";
import { placeAtEnd } from "@/features/outfits/place";
import {
  addFromTrip,
  addPackingItems,
  addToBag,
} from "@/features/packing/actions";
import { legOf } from "@/features/packing/leg";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { locateTrip } from "@/features/travel/locate-trip";
import { TRAVEL_MODE_VALUES } from "@/features/travel/modes";
import { getTrip } from "@/features/trips/queries";
import { db, unwrap } from "@/lib/db";
import { day, id, text, time } from "@/lib/forms";

const typed = z.object({
  title: text(120),
  category: z.enum(ACTIVITY_CATEGORY_VALUES),
  status: z.enum(ACTIVITY_STATUS_VALUES),
  travel_mode: z.enum(TRAVEL_MODE_VALUES).nullable(),
  /** Null for an idea that has no day yet. */
  day: day.nullable(),
  start_time: time.nullable(),
  end_time: time.nullable(),
  end_day: day.nullable(),
  place_at: z.number().int().min(0).max(1439).nullable(),
  /** "after lunch". */
  beside: z
    .string()
    .regex(/^(before|after) (breakfast|lunch|dinner)$/)
    .nullable(),
});
export type NewPlan = z.input<typeof typed>;

/** Adds the plan in the add panel, and returns what `takeBack` needs. */
export async function addPlan(
  spaceKey: string,
  tripId: string,
  input: NewPlan,
): Promise<Inserted> {
  const { beside, day: on, ...plan } = typed.parse(input);
  const trip = await getTrip(spaceKey, tripId);
  const added = await insertPlan(spaceKey, trip, {
    ...plan,
    // Every plan has a day. Nothing shows an idea's until it is placed.
    day: on ?? trip.start_date,
    on_shelf: on === null,
    beside: beside ? readByAMeal(`Plan ${beside}`) : null,
  });
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
  return added;
}

const inserted: z.ZodType<Inserted> = z.discriminatedUnion("did", [
  z.object({ did: z.literal("added"), ids: z.array(id).max(8) }),
  z.object({ did: z.literal("check-out"), id, was: time.nullable() }),
]);

/** Undo for `addPlan`, and for a booking that was added. */
export async function takeBack(
  spaceKey: string,
  tripId: string,
  what: Inserted,
) {
  const added = inserted.parse(what);
  const table = db(spaceKey);
  unwrap(
    added.did === "added"
      ? await table.from("activities").delete().in("id", added.ids)
      : await table
          .from("activities")
          .update({ end_time: added.was })
          .eq("id", added.id),
  );
  after(() => locateTrip(spaceKey, id.parse(tripId)));
  refresh();
}

/**
 * Starts a look for a plan, or for a day with none, and returns its id to
 * open it on. For a day it goes after everything else worn that day.
 */
export async function startLook(
  spaceKey: string,
  tripId: string,
  wornFor: { plan: string } | { day: string },
  personId: string | null,
  name: string,
): Promise<string> {
  if ("plan" in wornFor) {
    return addOutfit(spaceKey, tripId, wornFor.plan, personId, name);
  }
  const on = day.parse(wornFor.day);
  const that = unwrap(
    await db(spaceKey)
      .from("outfits")
      .select("day_place")
      .eq("trip_id", id.parse(tripId))
      .eq("day", on),
  );
  const place = placeAtEnd(
    "evening",
    that.flatMap(({ day_place }) => day_place ?? []),
  );
  return addOutfit(spaceKey, tripId, { day: on, place }, personId, name);
}

/**
 * Puts what was typed on the packing list, or in a bag, and returns the
 * things that are new, so they can be taken off again. On the way home it is
 * something got on the trip.
 */
export async function addThings(
  spaceKey: string,
  tripId: string,
  who: string | null,
  bagId: string | null,
  input: string,
): Promise<string[]> {
  const trip = await getTrip(spaceKey, tripId);
  const listed = async () =>
    unwrap(
      await db(spaceKey)
        .from("packing_items")
        .select("id, name")
        .eq("trip_id", trip.id),
    );
  const before = new Set((await listed()).map((thing) => thing.id));
  if (legOf(trip) === "home") {
    await addFromTrip(spaceKey, tripId, who, bagId, input);
  } else if (bagId) {
    await addToBag(spaceKey, tripId, who, bagId, input);
  } else {
    await addPackingItems(spaceKey, tripId, who, input);
  }
  // By name as well, in case someone else added something just now.
  const typed = parseQuickAdd(input).map(({ name }) => name.toLowerCase());
  return (await listed())
    .filter((thing) => !before.has(thing.id))
    .filter(({ name }) =>
      typed.some((one) => one.startsWith(name.toLowerCase())),
    )
    .map((thing) => thing.id);
}

/** Undo for `addThings`. */
export async function takeThingsOut(spaceKey: string, thingIds: string[]) {
  const ids = z.array(id).min(1).max(200).parse(thingIds);
  unwrap(await db(spaceKey).from("packing_items").delete().in("id", ids));
  refresh();
}
