"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { placeByAMeal } from "@/features/shelf/place";
import { locateTrip } from "@/features/travel/locate-trip";
import { TRAVEL_MODE_VALUES } from "@/features/travel/modes";
import { getTrip } from "@/features/trips/queries";
import type { Activity, ActivityStatus } from "@/lib/database.types";
import { addDays, daysBetween } from "@/lib/dates";
import { db, unwrap, unwrapRow } from "@/lib/db";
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
import { ACTIVITY_CATEGORY_VALUES, ACTIVITY_STATUS_VALUES } from "./categories";
import { byTime, stayName, stayPhrase } from "./days";
import { looseTimeStart, readByAMeal, readLooseTime } from "./loose-time";
import { parseQuickActivity, timeInName } from "./quick-add";

/** People paste links without the scheme; store them as working https links. */
const link = z
  .string()
  .trim()
  .max(500)
  .transform((value) =>
    /^https?:\/\//i.test(value) ? value : `https://${value}`,
  )
  .pipe(z.url());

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
        .update(
          plan.entry === null && "entry" in changes
            ? { ...changes, entry_ready: false }
            : changes,
        )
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
    unwrap(
      await client.from("activities").insert({
        ...plan,
        ...typed,
        trip_id: trip.id,
        space_id: trip.space_id,
      }),
    );
  }
  after(() => locateTrip(spaceKey, tripId));
  refresh();
  return ok;
}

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

/** Saves one line of a plan on its own: its note, or where it is. */
export async function savePlanText(
  spaceKey: string,
  activityId: string,
  field: "notes" | "location",
  value: string,
) {
  const fields = {
    notes: blankable(text(2000)),
    location: blankable(text(300)),
  };
  const kept = fields[z.enum(["notes", "location"]).parse(field)].parse(value);
  const plan = unwrapRow(
    await db(spaceKey)
      .from("activities")
      .update(field === "notes" ? { notes: kept } : { location: kept })
      .eq("id", id.parse(activityId))
      .select("trip_id")
      .single(),
  );
  if (field === "location") after(() => locateTrip(spaceKey, plan.trip_id));
  refresh();
}

/** Everything a deleted plan needs to come back as it was. */
export type RemovedPlan = {
  plan: Omit<Activity, "space_id">;
  /** The outfits that were picked for it. */
  outfits: string[];
};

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
    skipped_from: z.enum(["idea", "planned", "booked", "done"]).nullable(),
    created_at: z.string(),
  }),
  outfits: z.array(id),
});

/** Deletes a plan, and returns what `restorePlan` needs to put it back. */
export async function removePlan(
  spaceKey: string,
  activityId: string,
): Promise<RemovedPlan> {
  const client = db(spaceKey);
  const links = unwrap(
    await client
      .from("outfit_activities")
      .select("outfit_id")
      .eq("activity_id", id.parse(activityId)),
  );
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
  return { plan, outfits: links.map((link) => link.outfit_id) };
}

/** Puts a deleted plan back under the id it had, with its outfits. */
export async function restorePlan(spaceKey: string, removed: RemovedPlan) {
  const { plan, outfits } = removedPlan.parse(removed);
  const client = db(spaceKey);
  const trip = await getTrip(spaceKey, plan.trip_id);
  unwrap(
    await client
      .from("activities")
      .insert({ ...plan, trip_id: trip.id, space_id: trip.space_id }),
  );
  if (outfits.length > 0) {
    // An outfit may have been deleted in the meantime.
    const still = unwrap(
      await client.from("outfits").select("id").in("id", outfits),
    );
    unwrap(
      await client.from("outfit_activities").insert(
        still.map((outfit) => ({
          outfit_id: outfit.id,
          activity_id: plan.id,
          space_id: trip.space_id,
        })),
      ),
    );
  }
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
}

/**
 * Moves a plan to another day, keeping its time. A stay keeps its number of
 * nights, so its check-out day moves with it.
 */
export async function moveActivity(
  spaceKey: string,
  activityId: string,
  toDay: string,
) {
  const to = day.parse(toDay);
  const client = db(spaceKey);
  const plan = unwrapRow(
    await client
      .from("activities")
      .select("trip_id, day, end_day")
      .eq("id", id.parse(activityId))
      .single(),
  );
  if (plan.day === to) return;
  unwrap(
    await client
      .from("activities")
      .update({
        day: to,
        end_day: plan.end_day
          ? addDays(to, daysBetween(plan.day, plan.end_day))
          : null,
      })
      .eq("id", activityId),
  );
  // It is now reached from a different plan, and so is the one after it.
  after(() => locateTrip(spaceKey, plan.trip_id));
  refresh();
}

/**
 * Adds the trip back to a stay at the end of a day: "Back to Fieldstone
 * Lodge", at the stay's address, by the same means as the day's last plan.
 * Returns the new plan's id, so it can be taken back.
 */
export async function addReturnToStay(
  spaceKey: string,
  stayId: string,
  dayText: string,
): Promise<string> {
  const on = day.parse(dayText);
  const client = db(spaceKey);
  const stay = unwrapRow(
    await client
      .from("activities")
      .select("trip_id, space_id, title, location")
      .eq("id", id.parse(stayId))
      .eq("category", "lodging")
      .single(),
  );
  const sameDay = unwrap(
    await client
      .from("activities")
      .select("*")
      .eq("trip_id", stay.trip_id)
      .eq("on_shelf", false)
      .eq("day", on),
  );
  const last = sameDay
    .filter(
      (plan) =>
        plan.category !== "lodging" &&
        plan.status !== "idea" &&
        plan.status !== "skipped",
    )
    .sort(byTime)
    .at(-1);
  const name = stayName(stay.title);
  const [added] = unwrap(
    await client
      .from("activities")
      .insert({
        title: `Back to ${stayPhrase(stay.title)}`.slice(0, 120),
        category: "travel",
        status: "planned",
        day: on,
        // Found on the map by its address, or else by its name, if it has
        // one of its own.
        location:
          stay.location ?? (stayPhrase(stay.title) === name ? name : null),
        travel_mode: last?.travel_mode ?? null,
        trip_id: stay.trip_id,
        space_id: stay.space_id,
      })
      .select("id"),
  );
  after(() => locateTrip(spaceKey, stay.trip_id));
  refresh();
  return added.id;
}

/**
 * Reads when a plan is from words that hold no hour: "Museum in the
 * afternoon", "Skating after lunch". It gets a place in the day and no time.
 */
async function looseTimeOf(
  spaceKey: string,
  tripId: string,
  on: string,
  title: string,
  /** It is being added at a time, which only a clear word goes before. */
  hasTime: boolean,
): Promise<Partial<Pick<Activity, "title" | "place_at" | "start_time">>> {
  const loose = { start_time: null };
  const beside = readByAMeal(title);
  if (beside) {
    const plans = unwrap(
      await db(spaceKey)
        .from("activities")
        .select("*")
        .eq("trip_id", tripId)
        .eq("day", on)
        .eq("on_shelf", false),
    )
      .filter((plan) => plan.status !== "idea" && plan.status !== "skipped")
      .sort(byTime);
    return {
      ...loose,
      title: beside.title,
      place_at: placeByAMeal(plans, beside),
    };
  }
  const { title: rest, part } = readLooseTime(title);
  // "Lunch at the deli" says when it is only as long as nothing else does.
  if (!part || (hasTime && rest === title)) return {};
  return { ...loose, title: rest, place_at: looseTimeStart(part) };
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
  const read = parseQuickActivity(input.slice(0, 300));
  if (!read) return;
  const trip = await getTrip(spaceKey, tripId);
  const on = day.parse(dayText);
  const parsed = {
    ...read,
    start_time: read.start_time ?? time.nullable().parse(at),
    ...(read.start_time
      ? null
      : await looseTimeOf(spaceKey, trip.id, on, read.title, at !== null)),
  };
  const client = db(spaceKey);
  const checkingOut = /\bcheck(ing)?[\s-]*out\b/i.test(parsed.title);
  // "Check out 11am" on the day a stay ends is that stay's check-out time,
  // not a second plan beside the line the stay already puts on that day.
  if (checkingOut && parsed.start_time) {
    const ending = unwrap(
      await client
        .from("activities")
        .select("id")
        .eq("trip_id", trip.id)
        .eq("category", "lodging")
        .eq("end_day", on),
    );
    if (ending.length === 1) {
      unwrap(
        await client
          .from("activities")
          .update({ end_time: parsed.start_time })
          .eq("id", ending[0].id),
      );
      refresh();
      return;
    }
  }
  // "Check in at the lodge" is a stay, and a stay with no check-out day
  // covers no nights. Assume the rest of the trip; it is easy to shorten.
  const staysUntil =
    parsed.category === "lodging" && !checkingOut && on < trip.end_date
      ? trip.end_date
      : null;
  unwrap(
    await client.from("activities").insert({
      ...parsed,
      day: on,
      end_day: staysUntil,
      trip_id: trip.id,
      space_id: trip.space_id,
    }),
  );
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
}

export async function setActivityStatus(
  spaceKey: string,
  activityId: string,
  status: ActivityStatus,
) {
  const saved = unwrapRow(
    await db(spaceKey)
      .from("activities")
      .update({ status: z.enum(ACTIVITY_STATUS_VALUES).parse(status) })
      .eq("id", id.parse(activityId))
      .select("trip_id")
      .single(),
  );
  // Picking a maybe changes which plan the next one is reached from.
  after(() => locateTrip(spaceKey, saved.trip_id));
  refresh();
}

/** Ticks off the ticket, pass or booking a plan needs, or unticks it. */
export async function setEntryReady(
  spaceKey: string,
  activityId: string,
  ready: boolean,
) {
  unwrap(
    await db(spaceKey)
      .from("activities")
      .update({ entry_ready: z.boolean().parse(ready) })
      .eq("id", id.parse(activityId)),
  );
  refresh();
}
