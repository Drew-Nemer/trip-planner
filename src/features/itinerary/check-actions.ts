"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import { db, unwrap } from "@/lib/db";
import { day, id, time } from "@/lib/forms";
import type { PutBack } from "@/lib/stays";
import type { PlanSlot } from "./slots";

const slot: z.ZodType<PlanSlot> = z.object({
  day,
  start_time: time.nullable(),
  end_time: time.nullable(),
  leave_at: time.nullable(),
});

type Narrowed<Query> = {
  eq(column: string, value: string): Query;
  is(column: string, value: null): Query;
};

/** Narrows a query to plans that have exactly these times. */
function withTimes<Query extends Narrowed<Query>>(
  query: Query,
  { day, ...times }: PlanSlot,
): Query {
  let narrowed = query.eq("day", day);
  for (const [field, value] of Object.entries(times)) {
    narrowed =
      value === null ? narrowed.is(field, null) : narrowed.eq(field, value);
  }
  return narrowed;
}

/**
 * Gives one plan other times if it still has the old ones. Its trip, or null.
 * One that has the new ones already counts too: that is the same save sent
 * twice, because the first answer got lost.
 */
async function retime(
  spaceKey: string,
  planId: string,
  from: PlanSlot,
  to: PlanSlot,
): Promise<string | null> {
  const plans = () => db(spaceKey).from("activities");
  const [plan, was, is] = [id.parse(planId), slot.parse(from), slot.parse(to)];
  const [moved] = unwrap(
    await withTimes(plans().update(is).eq("id", plan), was).select("trip_id"),
  );
  if (moved) return moved.trip_id;
  const [there] = unwrap(
    await withTimes(plans().select("trip_id").eq("id", plan), is),
  );
  return there?.trip_id ?? null;
}

/**
 * Gives a plan other times, as long as it still has the ones the suggestion
 * was made for. Returns false, and changes nothing, when somebody has moved
 * it since.
 */
export async function setPlanTimes(
  spaceKey: string,
  planId: string,
  from: PlanSlot,
  to: PlanSlot,
): Promise<boolean> {
  const tripId = await retime(spaceKey, planId, from, to);
  // It may be reached from another plan now, and so may the one after it.
  if (tripId) after(() => locateTrip(spaceKey, tripId));
  refresh();
  return tripId !== null;
}

/** Undo for `setPlanTimes`, with the same times. Says so when it can't. */
export async function undoPlanTimes(
  spaceKey: string,
  planId: string,
  from: PlanSlot,
  to: PlanSlot,
): Promise<PutBack> {
  const isBack = await setPlanTimes(spaceKey, planId, to, from);
  const stays = "That plan has changed since, so it stays as it is now";
  return { stays: isBack ? null : stays };
}

/** The most plans that move together: more than a day ever holds. */
const MOST_AT_ONCE = 60;

/**
 * The same for several plans at once, such as the rest of a day that runs
 * late. Returns the ids of those that moved: one that somebody has changed
 * since stays as they left it. When one can't be saved, the others go back.
 */
export async function setTimesTogether(
  spaceKey: string,
  changes: { id: string; from: PlanSlot; to: PlanSlot }[],
): Promise<string[]> {
  const all = z
    .array(z.object({ id, from: slot, to: slot }))
    .min(1)
    .max(MOST_AT_ONCE)
    .parse(changes);
  const tries = await Promise.allSettled(
    all.map((one) => retime(spaceKey, one.id, one.from, one.to)),
  );
  const failed = tries.find((one) => one.status === "rejected");
  if (failed) {
    // Also the one that failed: it may have arrived all the same.
    await Promise.allSettled(
      all.map((one) => retime(spaceKey, one.id, one.to, one.from)),
    );
    refresh();
    throw failed.reason;
  }
  const trips = tries.map((one) =>
    one.status === "fulfilled" ? one.value : null,
  );
  const tripId = trips.find((found) => found !== null);
  if (tripId) after(() => locateTrip(spaceKey, tripId));
  refresh();
  return all.filter((_, index) => trips[index]).map((one) => one.id);
}

/** Remembers that problems are fine as they are, or brings them back. */
export async function setCheckQuiet(
  spaceKey: string,
  tripId: string,
  checkKeys: string | string[],
  quiet: boolean,
) {
  const keys = z
    .array(z.string().min(1).max(200))
    .min(1)
    .max(200)
    .parse([checkKeys].flat());
  const trip = await getTrip(spaceKey, id.parse(tripId));
  const table = db(spaceKey).from("quiet_checks");
  if (z.boolean().parse(quiet)) {
    unwrap(
      await table.upsert(
        keys.map((key) => ({ trip_id: trip.id, space_id: trip.space_id, key })),
        { onConflict: "trip_id,key", ignoreDuplicates: true },
      ),
    );
  } else {
    unwrap(await table.delete().eq("trip_id", trip.id).in("key", keys));
  }
  refresh();
}
