"use server";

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
import * as packing from "@/features/packing/actions";
import {
  droppedOf,
  forLeg,
  legOf,
  notComing,
  placeOf,
} from "@/features/packing/leg";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { readTyped, type Typed } from "@/features/packing/typing";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { listPeople } from "@/features/spaces/queries";
import { locateTrip } from "@/features/travel/locate-trip";
import { TRAVEL_MODE_VALUES } from "@/features/travel/modes";
import { getTrip } from "@/features/trips/queries";
import { db, unwrap } from "@/lib/db";
import { day, id, point, text, time } from "@/lib/forms";
import { refresh } from "@/lib/refresh";

const typed = z.object({
  title: text(120),
  category: z.enum(ACTIVITY_CATEGORY_VALUES),
  status: z.enum(ACTIVITY_STATUS_VALUES),
  travel_mode: z.enum(TRAVEL_MODE_VALUES).nullable(),
  goes_to: z.enum(["stay", "home"]).nullable(),
  location: text(300).nullable(),
  /** Where the map has it, when it was picked from the map. */
  point: point.nullable(),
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
  /** What was said beside its name. */
  notes: text(2000).nullable(),
});
export type NewPlan = z.input<typeof typed>;

/** Adds the plan in the add panel, and returns what `takeBack` needs. */
export async function addPlan(
  spaceKey: string,
  tripId: string,
  input: NewPlan,
  /** The id it gets, made on the phone: see `sendOnce`. */
  as?: string,
): Promise<Inserted> {
  const { beside, day: on, ...plan } = typed.parse(input);
  const trip = await getTrip(spaceKey, tripId);
  const added = await insertPlan(
    spaceKey,
    trip,
    {
      ...plan,
      // Every plan has a day. Nothing shows an idea's until it is placed.
      day: on ?? trip.start_date,
      on_shelf: on === null,
      beside: beside ? readByAMeal(`Plan ${beside}`) : null,
    },
    id.nullable().parse(as ?? null),
  );
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
  return added;
}

const inserted: z.ZodType<Inserted> = z.discriminatedUnion("did", [
  z.object({ did: z.literal("added"), ids: z.array(id).max(8) }),
  z.object({
    did: z.literal("check-out"),
    id,
    was: time.nullable(),
    notes: z.string().nullable().optional(),
  }),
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
          .update({
            end_time: added.was,
            ...(added.notes !== undefined && { notes: added.notes }),
          })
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

/** What adding things did, for the line that says so and for its Undo. */
export type Packed = Awaited<ReturnType<typeof addThings>>;

/**
 * Puts things on the packing list, each in its bag. What was on the list
 * already moves there, and what was not coming comes after all. On the way
 * home it is something got on the trip.
 */
export async function addThings(
  spaceKey: string,
  tripId: string,
  who: string | null,
  to: { bagId: string | null; things: string }[],
) {
  const [trip, items, people, { onTrip }] = await Promise.all([
    getTrip(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    listBags(spaceKey, tripId),
  ]);
  const leg = legOf(trip);
  const readings = to.map(({ bagId, things }) =>
    readTyped(parseQuickAdd(things), {
      items: forLeg(items, leg),
      gone: notComing(items, leg),
      owners: who === EACH_PERSON ? people.map(({ id }) => id) : [who],
      bag: onTrip.find(({ id }) => id === bagId) ?? null,
      leg,
      tripId,
    }),
  );
  const added = await packing.addThings(spaceKey, tripId, who, to, leg);
  const moved = readings.flatMap((one) => one.moved);
  const back = readings.flatMap((one) => one.back);
  const more = readings.flatMap(moreOf);
  const said = ({ id, name }: { id: string; name: string }) => {
    const raised = more.find((one) => one.id === id);
    return raised ? `${name} ×${raised.now}` : name;
  };
  return {
    added,
    /** What was not new, with the number where there are more of it now. */
    moved: moved.map(said),
    back: back.map(said),
    more: more.filter(({ isHere }) => isHere),
    before: {
      leg,
      places: [...moved, ...back].map(placeOf),
      dropped: droppedOf(back),
      amounts: more.map(({ id, quantity }) => ({ id, quantity })),
    },
  };
}

/** What was on the list and is there in a higher number now. */
const moreOf = ({ changes, here, moved, back }: Typed) =>
  [...here, ...moved, ...back].flatMap((item) => {
    const { id, name, quantity } = item;
    const now = changes.get(id)?.quantity ?? quantity;
    return now > quantity
      ? [{ id, name, quantity, now, isHere: here.includes(item) }]
      : [];
  });

const amounts = z
  .array(z.object({ id, quantity: z.number().int().min(1).max(99) }))
  .max(500);

/** Undo for `addThings`. */
export async function takeThingsOut(
  spaceKey: string,
  { added, before }: Packed,
) {
  if (added.length > 0) await packing.removeItems(spaceKey, added);
  if (before.places.length > 0) {
    await packing.restoreItems(spaceKey, before.places, before.leg);
  }
  if (before.dropped.length > 0) {
    await packing.setComing(spaceKey, before.dropped, false);
  }
  if (before.amounts.length > 0) {
    await Promise.all(
      amounts
        .parse(before.amounts)
        .map(async ({ id, quantity }) =>
          unwrap(
            await db(spaceKey)
              .from("packing_items")
              .update({ quantity })
              .eq("id", id),
          ),
        ),
    );
    refresh();
  }
}
