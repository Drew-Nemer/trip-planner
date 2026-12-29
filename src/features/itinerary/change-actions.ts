"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import type { Activity } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { id } from "@/lib/forms";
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

/** The parts of a plan that decide how long it takes to get somewhere. */
const MOVES = [
  "day",
  "start_time",
  "end_day",
  "status",
  "category",
  "title",
  "location",
  "travel_mode",
  "travel_minutes",
  "leave_at",
] as const;

/**
 * Changes a plan, field by field, and says what it was before. `settle`
 * decides what the change means for the rest of the plan.
 */
export async function changePlan(
  spaceKey: string,
  planId: string,
  change: PlanChange,
): Promise<Changed> {
  const read = planChange.safeParse(change);
  if (!read.success) {
    return { ok: false, error: read.error.issues[0].message };
  }
  const client = db(spaceKey);
  const plan: Activity = unwrapRow(
    await client
      .from("activities")
      .select("*")
      .eq("id", id.parse(planId))
      .single(),
  );
  const trip = await getTrip(spaceKey, plan.trip_id);
  const settled = settle(plan, read.data, trip);
  if (!settled.ok) return settled;
  const { set } = settled;
  if (Object.keys(set).length === 0) {
    return { ok: true, before: [], ended: [] };
  }
  unwrap(await client.from("activities").update(set).eq("id", plan.id));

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
