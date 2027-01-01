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
import type { PutBack } from "@/lib/stays";
import {
  endedBy,
  type PlanBefore,
  type PlanChange,
  puttingBack,
  settle,
  staysWords,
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
  // Which plan it comes after, while it has no hour.
  "place_at",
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

type Narrowed<Query> = {
  eq(column: "notes", value: string): Query;
  is(column: "notes", value: null): Query;
};

/** Saves only if it is still the note just read. */
function whileNoteIs<Query extends Narrowed<Query>>(
  save: Query,
  notes: string | null,
): Query {
  if (notes === null) return save.is("notes", null);
  return encodeURIComponent(notes).length < LONGEST_CONDITION
    ? save.eq("notes", notes)
    : save;
}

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
  const update = client
    .from("activities")
    .update({ ...set, ...(found && { ...found, located_as: set.location }) })
    .eq("id", plan.id);
  const kept = unwrap(
    await (isShared ? whileNoteIs(update, plan.notes) : update).select("id"),
  );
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
      { id: plan.id, was: wasBefore(plan, set), is: set },
      ...ended.map((other) => ({
        id: other.id,
        was: { end_day: other.end_day },
        is: { end_day: now.day },
      })),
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

/**
 * Undoes changes: each plan gets back what it had. What somebody changed since
 * then stays, and `stays` says so in words.
 */
export async function putBackPlans(
  spaceKey: string,
  before: PlanBefore,
): Promise<PutBack> {
  const plans = Map.groupBy(planBefore.parse(before), (change) => change.id);
  const stays: string[] = [];
  let tripId: string | null = null;
  for (const [planId, changes] of plans) {
    const back = await putBackOne(spaceKey, planId, changes);
    const isQuiet = changes.every(({ quiet }) => quiet);
    if (back.stays && !isQuiet) stays.push(back.stays);
    tripId = back.tripId ?? tripId;
  }
  const moved = tripId;
  if (moved) after(() => locateTrip(spaceKey, moved));
  refresh();
  return { stays: stays.join(". ") || null };
}

async function putBackOne(
  spaceKey: string,
  planId: string,
  changes: PlanBefore,
): Promise<PutBack & { tripId: string | null }> {
  const plans = () => db(spaceKey).from("activities");
  for (let tries = 0; tries < TRIES; tries++) {
    const [plan]: Activity[] = unwrap(
      await plans().select("*").eq("id", planId),
    );
    if (!plan) {
      const stays = "It was deleted since, so there is nothing to put back";
      return { stays, tripId: null };
    }
    const { set, stays } = puttingBack(plan, changes);
    const isPartly = Object.keys(set).length > 0;
    if (isPartly) {
      const update = plans().update(set).eq("id", planId);
      const kept = unwrap(
        await ("notes" in set
          ? whileNoteIs(update, plan.notes)
          : update
        ).select("id"),
      );
      if (kept.length === 0) continue;
    }
    const title = set.title ?? plan.title;
    return {
      stays: stays && staysWords(title, stays, isPartly),
      tripId: plan.trip_id,
    };
  }
  throw new Error("The plan kept changing while it was being put back");
}
