"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import type { Point } from "@/features/travel/distance";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import type { Activity } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { deletedMeanwhile, id, time } from "@/lib/forms";
import {
  endedBy,
  type PlanBefore,
  type PlanChange,
  settle,
  wasBefore,
} from "./change-plan";
import { planBefore, planChange } from "./plan-fields";

export type Changed =
  | {
      ok: true;
      /** What to hand to `putBackPlans` to undo it. */
      before: PlanBefore;
      /** Names of the stays that now end when this one starts. */
      ended: string[];
    }
  | { ok: false; error: string };

const point = z.strictObject({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

/** The parts of a plan that decide how long it takes to get somewhere. */
const MOVES = [
  "day",
  "start_time",
  "end_day",
  "status",
  "category",
  "title",
  "location",
  "arrives_at",
  "goes_to",
  "travel_mode",
  "travel_minutes",
  "spare_minutes",
  "leave_at",
  // Without someone there, the others may come from somewhere else.
  "goers",
] as const;

/**
 * Changes a plan, field by field, and says what it was before. `settle`
 * decides what the change means for the rest of the plan.
 */
export async function changePlan(
  spaceKey: string,
  planId: string,
  change: PlanChange,
  /** Where the map has the new address, when it was picked from the map. */
  at?: Point,
): Promise<Changed> {
  const read = planChange.safeParse(change);
  if (!read.success) {
    return { ok: false, error: read.error.issues[0].message };
  }
  const client = db(spaceKey);
  const [plan]: Activity[] = unwrap(
    await client.from("activities").select("*").eq("id", id.parse(planId)),
  );
  // No refresh here: it would take the panel away with the words still in it.
  if (!plan) return deletedMeanwhile("plan");
  const trip = await getTrip(spaceKey, plan.trip_id);
  const settled = settle(plan, read.data, trip);
  if (!settled.ok) return settled;
  const { set } = settled;
  if (Object.keys(set).length === 0) {
    return { ok: true, before: [], ended: [] };
  }
  const found = at && set.location ? point.parse(at) : null;
  unwrap(
    await client
      .from("activities")
      .update({ ...set, ...(found && { ...found, located_as: set.location }) })
      .eq("id", plan.id),
  );

  const now = { ...plan, ...set };
  const ended =
    now.category === "lodging" && (set.day || set.category || set.status)
      ? await endStaysBefore(spaceKey, now)
      : [];
  if (MOVES.some((field) => field in set)) {
    after(() => locateTrip(spaceKey, plan.trip_id));
  }
  refresh();
  return {
    ok: true,
    before: [
      { id: plan.id, was: wasBefore(plan, set) },
      ...ended.map((stay) => ({ id: stay.id, was: { end_day: stay.end_day } })),
    ],
    ended: ended.map((stay) => stay.title),
  };
}

/** Checking in somewhere new ends the nights at the place before it. */
async function endStaysBefore(
  spaceKey: string,
  stay: Activity,
): Promise<Activity[]> {
  const client = db(spaceKey);
  const stays = unwrap(
    await client
      .from("activities")
      .select("*")
      .eq("trip_id", stay.trip_id)
      .eq("category", "lodging"),
  );
  const ending = endedBy(stay, stays);
  if (ending.length > 0) {
    unwrap(
      await client
        .from("activities")
        .update({ end_day: stay.day })
        .in(
          "id",
          ending.map((other) => other.id),
        ),
    );
  }
  return ending;
}

/**
 * Puts "Get ready" in the day before a plan, done by the time to set off.
 * Returns the new plan's id, so it can be taken out again.
 */
export async function addGetReady(
  spaceKey: string,
  planId: string,
  /** When to be ready: "HH:MM". */
  by: string,
): Promise<string | null> {
  const client = db(spaceKey);
  const plan: Activity = unwrapRow(
    await client
      .from("activities")
      .select("*")
      .eq("id", id.parse(planId))
      .single(),
  );
  const trip = await getTrip(spaceKey, plan.trip_id);
  const done = time.parse(by);
  const begins =
    Number(done.slice(0, 2)) * 60 +
    Number(done.slice(3, 5)) -
    trip.get_ready_minutes;
  // Before midnight it would be on the day before, and in the wrong place.
  if (begins < 0) return null;
  const [added] = unwrap(
    await client
      .from("activities")
      .insert({
        title: "Get ready",
        category: "downtime",
        status: "planned",
        day: plan.day,
        start_time: `${String(Math.floor(begins / 60)).padStart(2, "0")}:${String(begins % 60).padStart(2, "0")}`,
        goers: plan.goers,
        trip_id: plan.trip_id,
        space_id: plan.space_id,
      })
      .select("id"),
  );
  refresh();
  return added.id;
}

/** Undoes a change: each plan gets the fields back that it had. */
export async function putBackPlans(spaceKey: string, before: PlanBefore) {
  const client = db(spaceKey);
  let tripId: string | null = null;
  for (const { id: planId, was } of planBefore.parse(before)) {
    if (Object.keys(was).length === 0) continue;
    const [plan] = unwrap(
      await client
        .from("activities")
        .update(was)
        .eq("id", planId)
        .select("trip_id"),
    );
    tripId = plan?.trip_id ?? tripId;
  }
  const moved = tripId;
  if (moved) after(() => locateTrip(spaceKey, moved));
  refresh();
}
