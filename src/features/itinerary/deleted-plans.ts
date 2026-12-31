import "server-only";
import { io } from "next/cache";
import type { Activity, SaidThen } from "@/lib/database.types";
import { db, unwrap, unwrapOrNone } from "@/lib/db";
import { partOfDay } from "./loose-time";

/** How long a deleted plan is shown. Its photo waits as long in the database. */
const SHOWN_DAYS = 30;

/** A deleted plan, as the end of its day names it. */
export type DeletedLine = {
  id: string;
  title: string;
  /** "10:00:00". */
  start_time: string | null;
  /** "Morning", for one that only had a part of the day. */
  part: string | null;
};

/**
 * Writes down a plan that is about to be deleted. When that can't be done the
 * plan is deleted all the same, and Undo still has all it needs.
 */
export async function writeDownDeleted(
  spaceKey: string,
  { space_id, ...plan }: Activity,
  outfits: string[],
  said: SaidThen[],
) {
  const { error } = await db(spaceKey)
    .from("deleted_plans")
    .upsert(
      {
        id: plan.id,
        space_id,
        trip_id: plan.trip_id,
        plan: said.length > 0 ? { ...plan, said } : plan,
        outfits,
        // The database's own clock, which its photos go by as well.
        deleted_at: "now",
      },
      { onConflict: "id,space_id" },
    );
  if (error) console.error("A deleted plan was not kept:", error.message);
}

type Kept = Pick<
  Activity,
  "id" | "title" | "day" | "start_time" | "place_at" | "on_shelf"
>;

/**
 * What was deleted from the days of a trip in the last month and has not come
 * back since, by the day it was on, the latest first. A plan comes back under
 * the id it had, so one that is there again is simply left out.
 */
export async function listDeletedPlans(
  spaceKey: string,
  tripId: string,
): Promise<Map<string, DeletedLine[]>> {
  await io();
  const since = new Date();
  since.setUTCDate(since.getUTCDate() - SHOWN_DAYS);
  const client = db(spaceKey);
  const deleted = unwrapOrNone(
    await client
      .from("deleted_plans")
      // What is in the plan is nothing the client's types can read, so it is
      // told.
      .select<string, Kept>(
        "id, title:plan->>title, day:plan->>day, start_time:plan->>start_time, place_at:plan->place_at, on_shelf:plan->on_shelf",
      )
      .eq("trip_id", tripId)
      .gte("deleted_at", since.toISOString())
      .order("deleted_at", { ascending: false }),
    "Deleted plans",
  ).filter(({ on_shelf }) => !on_shelf);
  if (deleted.length === 0) return new Map();
  const there = new Set(
    unwrap(
      await client.from("activities").select("id").eq("trip_id", tripId),
    ).map(({ id }) => id),
  );
  const byDay = new Map<string, DeletedLine[]>();
  for (const plan of deleted) {
    if (there.has(plan.id)) continue;
    const { id, title, start_time, day } = plan;
    const line = { id, title, start_time, part: partOfDay(plan) };
    byDay.set(day, [...(byDay.get(day) ?? []), line]);
  }
  return byDay;
}
