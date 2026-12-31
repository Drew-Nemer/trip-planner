"use server";

import { after } from "next/server";
import { z } from "zod";
import { bothNotes } from "@/features/outfits/both-notes";
import type { Point } from "@/features/travel/distance";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import type { Activity } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import { deletedMeanwhile, id, point, time } from "@/lib/forms";
import { refresh } from "@/lib/refresh";
import {
  endedBy,
  type PlanBefore,
  type PlanChange,
  settle,
  wasBefore,
} from "./change-plan";
import { insertOnce } from "./insert-plan";
import { planBefore, planChange } from "./plan-fields";

export type Changed =
  | {
      ok: true;
      /** What to hand to `putBackPlans` to undo it. */
      before: PlanBefore;
      /** Names of the stays that now end when this one starts. */
      ended: string[];
      /** The note as it is now, when it also holds what someone else wrote. */
      note?: string;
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
  "arrives_at",
  "goes_to",
  "travel_mode",
  "travel_minutes",
  "spare_minutes",
  "leave_at",
  // Without someone there, the others may come from somewhere else.
  "goers",
] as const;

/** As long as a note about a plan can be. */
const LONGEST_NOTE = 2000;
/** A condition travels in the address of a request, which has to stay short. */
const LONGEST_CONDITION = 4000;
/** How often a note is read again when somebody else was a moment quicker. */
const TRIES = 3;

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
  /**
   * The note as it was when the typing began. With it, what somebody else
   * wrote there meanwhile stays too.
   */
  noteWas?: string,
): Promise<Changed> {
  const read = planChange.safeParse(change);
  if (!read.success) {
    return { ok: false, error: read.error.issues[0].message };
  }
  const was = z.string().max(4000).optional().parse(noteWas);
  for (let tries = 0; tries < TRIES; tries++) {
    const did = await changeOnce(spaceKey, planId, read.data, at, was);
    if (did) return did;
  }
  throw new Error("The plan kept changing while it was being saved");
}

/** Null when the plan or its note changed between the reading and the save. */
async function changeOnce(
  spaceKey: string,
  planId: string,
  change: PlanChange,
  at?: Point,
  noteWas?: string,
): Promise<Changed | null> {
  const client = db(spaceKey);
  const [plan]: Activity[] = unwrap(
    await client.from("activities").select("*").eq("id", id.parse(planId)),
  );
  // No refresh here: it would take the panel away with the words still in it.
  if (!plan) return deletedMeanwhile("plan");
  const mine = change.notes?.trim() ?? "";
  const isShared = change.notes !== undefined && noteWas !== undefined;
  const notes = isShared
    ? bothNotes(noteWas.trim(), mine, plan.notes?.trim() ?? "")
    : mine;
  if (notes.length > LONGEST_NOTE) {
    return {
      ok: false,
      error:
        "Someone else wrote in this note too, and both together are too long. What you typed is still here to copy.",
    };
  }
  const trip = await getTrip(spaceKey, plan.trip_id);
  const settled = settle(
    plan,
    isShared ? { ...change, notes: notes || null } : change,
    trip,
  );
  if (!settled.ok) return settled;
  const { set } = settled;
  const note = notes === mine ? {} : { note: notes };
  if (Object.keys(set).length === 0) {
    return { ok: true, before: [], ended: [], ...note };
  }
  const found = at && set.location ? point.parse(at) : null;
  let update = client
    .from("activities")
    .update({ ...set, ...(found && { ...found, located_as: set.location }) })
    .eq("id", plan.id);
  // Only if it is still the note just read.
  if (isShared && plan.notes === null) update = update.is("notes", null);
  else if (
    isShared &&
    plan.notes !== null &&
    encodeURIComponent(plan.notes).length < LONGEST_CONDITION
  ) {
    update = update.eq("notes", plan.notes);
  }
  const kept = unwrap(await update.select("id"));
  if (kept.length === 0) return null;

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
    ...note,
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
  /** The id it gets, made on the phone: see `sendOnce`. */
  as?: string,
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
  const added = await insertOnce(
    spaceKey,
    {
      title: "Get ready",
      category: "downtime",
      status: "planned",
      day: plan.day,
      start_time: `${String(Math.floor(begins / 60)).padStart(2, "0")}:${String(begins % 60).padStart(2, "0")}`,
      goers: plan.goers,
      trip_id: plan.trip_id,
      space_id: plan.space_id,
    },
    id.optional().parse(as) ?? null,
  );
  refresh();
  return added;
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
