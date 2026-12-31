"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { ACTIVITY_STATUS_VALUES } from "@/features/itinerary/categories";
import { getTripTimes } from "@/features/itinerary/check-queries";
import { dayContext } from "@/features/itinerary/day-problems";
import { parseQuickActivity } from "@/features/itinerary/quick-add";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import { addOnce, db, unwrap, unwrapRow } from "@/lib/db";
import { day, id, time } from "@/lib/forms";
import { put, type Spot, type Where, whereOf } from "./place";
import { saysWhere, withLostTime } from "./words";

const minute = z.number().int().min(0).max(1439);

const spots: z.ZodType<Spot> = z.discriminatedUnion("to", [
  z.object({ to: z.literal("shelf") }),
  z.object({ to: z.literal("day"), day }),
  z.object({ to: z.literal("part"), day, at: minute.nullable() }),
  z.object({ to: z.literal("time"), day, at: minute }),
  z.object({
    to: z.literal("gap"),
    day,
    from: minute,
    until: z.number().int().min(0).max(1440).nullable(),
  }),
  z.object({
    to: z.literal("beside"),
    plan: id,
    side: z.enum(["before", "after"]),
  }),
]);

const wheres: z.ZodType<Where[]> = z
  .array(
    z.object({
      id,
      day,
      status: z.enum(ACTIVITY_STATUS_VALUES),
      start_time: time.nullable(),
      end_time: time.nullable(),
      leave_at: time.nullable(),
      place_at: minute.nullable(),
      on_shelf: z.boolean(),
    }),
  )
  .min(1)
  .max(100);

/** What was done, in words, and what puts it back. */
export type Placed = { words: string; undo: Where[] };

async function write(
  spaceKey: string,
  [{ id: planId, ...where }, ...others]: Where[],
) {
  const plans = () => db(spaceKey).from("activities");
  // One after the other: the first is the plan itself, the rest only order.
  unwrapRow(await plans().update(where).eq("id", planId).select("id").single());
  for (const { id: other, ...order } of others) {
    unwrap(await plans().update(order).eq("id", other));
  }
}

/** Puts an idea or a plan on a day, in an order, or back on the shelf. */
export async function placePlan(
  spaceKey: string,
  planId: string,
  target: Spot,
): Promise<Placed> {
  const spot = spots.parse(target);
  const plan = unwrapRow(
    await db(spaceKey)
      .from("activities")
      .select("*")
      .eq("id", id.parse(planId))
      .single(),
  );
  const { activities, known } = await getTripTimes(spaceKey, plan.trip_id);
  const changes = put(plan, spot, activities, dayContext(activities, known));
  const byId = new Map([...activities, plan].map((each) => [each.id, each]));
  await write(spaceKey, changes);
  // It is reached from another plan now, and so is the one after it.
  after(() => locateTrip(spaceKey, plan.trip_id));
  refresh();
  return {
    words: withLostTime(
      saysWhere(plan.title, changes[0], spot, activities),
      plan,
      changes[0],
    ),
    undo: changes.flatMap(({ id }) => {
      const was = byId.get(id);
      return was ? [whereOf(was)] : [];
    }),
  };
}

/** Undo for `placePlan`: everything back where it was. */
export async function putBack(spaceKey: string, tripId: string, was: Where[]) {
  await write(spaceKey, wheres.parse(was));
  after(() => locateTrip(spaceKey, id.parse(tripId)));
  refresh();
}

/** Writes down things to do, one on each line, without asking when. */
export async function addIdeas(
  spaceKey: string,
  tripId: string,
  input: string,
  /** The id the first of them gets, made on the phone: see `sendOnce`. */
  as?: string,
) {
  const lines = z
    .string()
    .max(4000)
    .parse(input)
    .split(/[\n;]/)
    // A list copied from somewhere else brings its dashes and numbers along.
    .map((line) => line.replace(/^\s*(?:[-*•]|\d+[.)])\s+/, "").trim())
    .filter(Boolean)
    .slice(0, 50);
  const trip = await getTrip(spaceKey, tripId);
  const ideas = lines.flatMap((line) => {
    const read = parseQuickActivity(line.slice(0, 120));
    return read ? [{ line, read }] : [];
  });
  if (ideas.length === 0) return;
  const rows = ideas.map(({ line, read }) => ({
    id: crypto.randomUUID() as string,
    // An idea keeps no time, so one that was typed stays in its name.
    title: read.start_time ? line.slice(0, 120) : read.title,
    category: read.category,
    travel_mode: read.travel_mode,
    status: "idea" as const,
    on_shelf: true,
    // Every plan has a day. Nothing shows this one until it is placed.
    day: trip.start_date,
    trip_id: trip.id,
    space_id: trip.space_id,
  }));
  const [{ title }, ...others] = rows;
  const plans = () => db(spaceKey).from("activities");
  // They go in together or not at all, so the first speaks for all of them.
  await addOnce(
    id.optional().parse(as),
    (id) => plans().insert([{ ...rows[0], id }, ...others]),
    (id) => plans().select("id").match({ id, title }).maybeSingle(),
  );
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
}
