"use server";

import { after } from "next/server";
import { z } from "zod";
import { readLine } from "@/features/add-plan/line";
import { REACHED } from "@/features/leaving/steps";
import { AGAIN } from "@/features/leaving/tick-again";
import { locateTrip } from "@/features/travel/locate-trip";
import { TRAVEL_MODE_VALUES } from "@/features/travel/modes";
import { getTrip } from "@/features/trips/queries";
import type { Activity, SaidThen } from "@/lib/database.types";
import { addDays, eachDay } from "@/lib/dates";
import { db, unwrap, unwrapOrNone, unwrapRow } from "@/lib/db";
import {
  type ActionResult,
  blankable,
  day,
  deletedMeanwhile,
  id,
  ok,
  parseForm,
  text,
  time,
} from "@/lib/forms";
import { refresh } from "@/lib/refresh";
import { ACTIVITY_CATEGORY_VALUES, ACTIVITY_STATUS_VALUES } from "./categories";
import { writeDownDeleted } from "./deleted-plans";
import { insertOnce, insertPlan } from "./insert-plan";
import { looseTimeStart } from "./loose-time";
import { link } from "./plan-fields";
import { timeInName } from "./quick-add";
import { DAY_MINUTES, toClock, toMinutes } from "./slots";

const activity = z
  .object({
    title: text(120),
    category: z.enum(ACTIVITY_CATEGORY_VALUES),
    status: z.enum(ACTIVITY_STATUS_VALUES),
    day,
    start_time: blankable(time),
    end_time: blankable(time),
    end_day: blankable(day),
    location: blankable(text(300)),
    url: blankable(link),
    phone: blankable(text(40)),
    confirmation: blankable(text(80)),
    cost: blankable(z.coerce.number().min(0).max(99_999_999)),
    notes: blankable(text(2000)),
    // Getting there. Blank means the trip's usual way, and an estimate.
    travel_mode: blankable(z.enum(TRAVEL_MODE_VALUES)),
    travel_minutes: blankable(z.coerce.number().int().min(0).max(1440)),
    leave_at: blankable(time),
    spare_minutes: blankable(z.coerce.number().int().min(0).max(720)),
    // Getting in: the ticket, pass or booking, and whether it is in hand.
    entry: blankable(text(120)),
    entry_ready: z.preprocess((value) => value === "on", z.boolean()),
  })
  .refine((value) => !value.end_day || value.end_day >= value.day, {
    path: ["end_day"],
    message: "It can't end before it starts",
  });

/** Creates an activity, or updates it when `activityId` is given. */
export async function saveActivity(
  spaceKey: string,
  tripId: string,
  activityId: string | null,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = parseForm(activity, formData);
  if ("failure" in parsed) return parsed.failure;
  // Nothing to get in with means nothing to have in hand.
  const plan = {
    ...parsed.data,
    entry_ready: parsed.data.entry !== null && parsed.data.entry_ready,
  };
  const client = db(spaceKey);
  if (activityId) {
    const { changes } = parsed;
    if (!changes) return ok;
    const kept = unwrap(
      await client
        .from("activities")
        .update({
          ...changes,
          ...("entry" in changes && !plan.entry && { entry_ready: false }),
          // An address of its own takes the place of "where they stay".
          ...("location" in changes && { goes_to: null }),
        })
        .eq("id", id.parse(activityId))
        .select("id"),
    );
    if (kept.length === 0) return deletedMeanwhile("plan");
  } else {
    const trip = await getTrip(spaceKey, tripId);
    // "Museum 2pm" with the time boxes left empty is a plan at 2 PM. A name
    // changed later is taken as typed.
    const typed =
      plan.start_time === null && plan.end_time === null
        ? timeInName(plan.title)
        : null;
    const row = {
      ...plan,
      ...typed,
      trip_id: trip.id,
      space_id: trip.space_id,
    };
    await insertOnce(spaceKey, row, parsed.as ?? null);
  }
  after(() => locateTrip(spaceKey, tripId));
  refresh();
  return ok;
}

/** Takes away a plan that was only just added. It isn't kept as deleted. */
export async function deleteActivity(spaceKey: string, activityId: string) {
  const [deleted] = unwrap(
    await db(spaceKey)
      .from("activities")
      .delete()
      .eq("id", id.parse(activityId))
      .select("trip_id"),
  );
  // The plan after it is now reached from somewhere else.
  if (deleted) after(() => locateTrip(spaceKey, deleted.trip_id));
  refresh();
}

/** Everything a deleted plan needs to come back as it was. */
export type RemovedPlan = {
  plan: Omit<Activity, "space_id">;
  /** The outfits that were picked for it. */
  outfits: string[];
  /** What was said about it. Left out by a page from before there was this. */
  said?: SaidThen[];
};

/**
 * A deleted plan is kept for a month, so one from before a column was added
 * comes without it. Give a new column a default here.
 */
const removedPlan: z.ZodType<RemovedPlan> = z.object({
  plan: z.object({
    id,
    trip_id: id,
    title: z.string().min(1),
    category: z.enum(ACTIVITY_CATEGORY_VALUES),
    status: z.enum(ACTIVITY_STATUS_VALUES),
    day,
    start_time: time.nullable(),
    end_time: time.nullable(),
    end_day: day.nullable(),
    location: z.string().nullable(),
    url: z
      .string()
      .regex(/^https?:\/\//i)
      .nullable(),
    phone: z.string().nullable(),
    confirmation: z.string().nullable(),
    cost: z.number().nullable(),
    notes: z.string().nullable(),
    lat: z.number().nullable(),
    lon: z.number().nullable(),
    located_as: z.string().nullable(),
    travel_mode: z.enum(TRAVEL_MODE_VALUES).nullable(),
    travel_minutes: z.number().nullable(),
    leave_at: time.nullable(),
    // Left out by a page that was open before there was such a thing.
    spare_minutes: z.number().int().min(0).max(720).nullable().default(null),
    entry: z.string().nullable(),
    entry_ready: z.boolean(),
    goers: z.array(id).min(1).max(20).nullable(),
    on_shelf: z.boolean(),
    place_at: z.number().int().min(0).max(1439).nullable(),
    arrives_at: z.string().nullable(),
    goes_to: z.enum(["stay", "home"]).nullable().default(null),
    skipped_from: z.enum(["idea", "planned", "booked", "done"]).nullable(),
    cancel_day: day.nullable(),
    cancel_time: time.nullable(),
    created_at: z.string(),
  }),
  outfits: z.array(id),
  said: z
    .array(
      z.object({
        leave_on: day,
        step: z.enum(REACHED),
        created_at: z.iso.datetime({ offset: true }),
      }),
    )
    .default([]),
});

/**
 * Deletes a plan, and returns what `restorePlan` needs to put it back. It is
 * written down first, so it can still come back once Undo is gone.
 */
export async function removePlan(
  spaceKey: string,
  activityId: string,
): Promise<RemovedPlan> {
  const client = db(spaceKey);
  id.parse(activityId);
  const [links, said, [there]] = await Promise.all([
    client
      .from("outfit_activities")
      .select("outfit_id")
      .eq("activity_id", activityId)
      .then(unwrap),
    // "We're here" and the like go with the plan, in the database.
    client
      .from("leaving_ticks")
      .select("leave_on, step, created_at")
      .eq("plan_id", activityId)
      .then((read) => unwrapOrNone(read, "What was said about a plan")),
    client.from("activities").select("*").eq("id", activityId).then(unwrap),
  ]);
  const outfits = links.map((link) => link.outfit_id);
  if (there) await writeDownDeleted(spaceKey, there, outfits, said);
  const { space_id: _, ...plan } = unwrapRow(
    await client
      .from("activities")
      .delete()
      .eq("id", activityId)
      .select("*")
      .single(),
  );
  // The plan after it is now reached from somewhere else.
  after(() => locateTrip(spaceKey, plan.trip_id));
  refresh();
  return { plan, outfits, said };
}

/** Puts back a plan that was deleted a while ago, from the end of its day. */
export async function bringBackPlan(spaceKey: string, planId: string) {
  const { plan, outfits } = unwrapRow(
    await db(spaceKey)
      .from("deleted_plans")
      .select("plan, outfits")
      .eq("id", id.parse(planId))
      .single(),
  );
  await restorePlan(spaceKey, { plan, outfits, said: plan.said });
}

/**
 * Puts a deleted plan back under the id it had, with its outfits and what was
 * said about it, so it doesn't ask again whether they are there. A second
 * Undo, after the signal went before the answer came, puts back what is
 * missing and leaves the rest.
 */
export async function restorePlan(spaceKey: string, removed: RemovedPlan) {
  const { plan, outfits, said = [] } = removedPlan.parse(removed);
  const client = db(spaceKey);
  const trip = await getTrip(spaceKey, plan.trip_id);
  unwrap(
    await client
      .from("activities")
      .upsert(
        { ...plan, trip_id: trip.id, space_id: trip.space_id },
        { ignoreDuplicates: true },
      ),
  );
  if (outfits.length > 0) {
    // An outfit may have been deleted in the meantime.
    const still = unwrap(
      await client.from("outfits").select("id").in("id", outfits),
    );
    unwrap(
      await client.from("outfit_activities").upsert(
        still.map((outfit) => ({
          outfit_id: outfit.id,
          activity_id: plan.id,
          space_id: trip.space_id,
        })),
        { ignoreDuplicates: true },
      ),
    );
  }
  if (said.length > 0) {
    unwrap(
      await client.from("leaving_ticks").upsert(
        said.map((one) => ({
          ...one,
          plan_id: plan.id,
          trip_id: trip.id,
          space_id: trip.space_id,
        })),
        AGAIN,
      ),
    );
  }
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
}

/**
 * Adds a plan from one typed line, working out its time and category. `at`
 * is the time it starts when the line does not say one.
 */
export async function quickAddActivity(
  spaceKey: string,
  tripId: string,
  dayText: string,
  input: string,
  at: string | null = null,
) {
  const trip = await getTrip(spaceKey, tripId);
  const on = day.parse(dayText);
  const read = readLine(input.slice(0, 300), {
    days: eachDay(trip.start_date, trip.end_date),
    near: on,
    today: null,
  });
  if (!read) return;
  const given = time.nullable().parse(at);
  // It is being added at a time, which only clear words go before: "after
  // lunch", "in the afternoon".
  const said = read.meal || (read.part && !read.byName);
  const start_time = read.start_time ?? (said ? null : given);
  // "Hike 3 hours" added at 8 ends at 11.
  const long = start_time && !read.start_time ? read.long : null;
  const nights = read.category === "lodging" ? read.nights : null;
  const starts = read.day ?? on;
  const added = await insertPlan(spaceKey, trip, {
    title: nights?.title ?? long?.title ?? read.title,
    category: read.category,
    status: read.status,
    travel_mode: read.travel_mode,
    goes_to: read.goes_to,
    location: read.address,
    day: starts,
    start_time,
    end_time:
      long && start_time
        ? toClock((toMinutes(start_time) + long.minutes) % DAY_MINUTES)
        : read.end_time,
    // "Check in at the lodge" is a stay, and a stay with no check-out day
    // covers no nights. Assume the rest of the trip, unless the line says
    // "3 nights"; it is easy to shorten.
    end_day: nights
      ? addDays(starts, nights.nights)
      : read.category === "lodging"
        ? trip.end_date
        : null,
    place_at: start_time || !read.part ? null : looseTimeStart(read.part),
    beside: start_time ? null : read.meal,
  });
  if (added.did === "added") after(() => locateTrip(spaceKey, trip.id));
  refresh();
}

/** Ticks off the ticket, pass or booking a plan needs, or unticks it. */
export async function setEntryReady(
  spaceKey: string,
  activityId: string,
  ready: boolean,
) {
  unwrapRow(
    await db(spaceKey)
      .from("activities")
      .update({ entry_ready: z.boolean().parse(ready) })
      .eq("id", id.parse(activityId))
      .select("id")
      .single(),
  );
  refresh();
}
