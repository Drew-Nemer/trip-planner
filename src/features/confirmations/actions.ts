"use server";

import { refresh } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { ACTIVITY_CATEGORY_VALUES } from "@/features/itinerary/categories";
import {
  type PlanBefore,
  settle,
  wasBefore,
} from "@/features/itinerary/change-plan";
import { insertOnce, isAsSent } from "@/features/itinerary/insert-plan";
import { fillPlan } from "@/features/still-open/fill-plan";
import { isWaiting, unbookedFor } from "@/features/still-open/unbooked";
import { locateTrip } from "@/features/travel/locate-trip";
import { getTrip } from "@/features/trips/queries";
import type { Activity } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { day, id, text, time } from "@/lib/forms";
import { fillIn, sameBooking } from "./again";

const plan = z.object({
  title: text(120),
  category: z.enum(ACTIVITY_CATEGORY_VALUES),
  day,
  start_time: time.nullable(),
  end_time: time.nullable(),
  end_day: day.nullable(),
  location: text(300).nullable(),
  confirmation: text(80).nullable(),
  phone: text(40).nullable(),
  url: z.url().max(500).nullable(),
  entry: text(120).nullable(),
  entry_ready: z.boolean(),
  notes: text(2000).nullable(),
  cancel_day: day.nullable(),
  cancel_time: time.nullable(),
  /** The plan it is for, when somebody said so. */
  onto: id.nullish(),
  /** The id it gets when it is new, made on the phone: see `sendOnce`. */
  as: id.nullish(),
});

export type ReadPlansAdded = {
  /** The plans that are new, for taking them back. */
  added: string[];
  /** Plans that were there without a booking, and have this one now. */
  filled: { id: string; title: string }[];
  /** What those were before, for `putBackPlans`. */
  before: PlanBefore;
};

/**
 * Saves the plans read from a confirmation, as booked. A plan that is
 * already there is filled in rather than added a second time, and keeps what
 * she typed, so pasting twice is harmless. That goes for a booking with the
 * same number, and for a plan that was only waiting to be booked.
 */
export async function addReadPlans(
  spaceKey: string,
  tripId: string,
  plans: unknown,
  /** The plan the booking was looked for from, if it was. */
  wanted: string | null = null,
): Promise<ReadPlansAdded> {
  const read = z.array(plan).min(1).max(8).parse(plans);
  const lookedFrom = id.nullable().parse(wanted);
  const trip = await getTrip(spaceKey, tripId);
  const client = db(spaceKey);
  let there: Activity[] = unwrap(
    await client.from("activities").select("*").eq("trip_id", trip.id),
  );
  const done: ReadPlansAdded = { added: [], filled: [], before: [] };
  const change = async (planId: string, set: Partial<Activity>) => {
    unwrap(await client.from("activities").update(set).eq("id", planId));
    there = there.map((one) => (one.id === planId ? { ...one, ...set } : one));
  };
  for (const { onto, as, ...found } of read) {
    // It arrived, and the answer that said so didn't.
    if (there.some((one) => one.id === as && isAsSent(one, found))) {
      done.added.push(as as string);
      continue;
    }
    const already = there.find((other) => sameBooking(other, found));
    if (already) {
      await change(already.id, fillIn(already, found));
      continue;
    }
    const open =
      there.find((one) => one.id === onto && isWaiting(one)) ??
      unbookedFor(there, found, lookedFrom);
    const settled =
      open && settle(open, fillPlan(open, found, trip).change, trip);
    if (open && settled?.ok) {
      done.before.push({
        id: open.id,
        was: wasBefore(open, settled.set),
        is: settled.set,
      });
      await change(open.id, settled.set);
      done.filled.push({
        id: open.id,
        title: settled.set.title ?? open.title,
      });
      continue;
    }
    const row = {
      ...found,
      status: "booked",
      trip_id: trip.id,
      space_id: trip.space_id,
    } as const;
    done.added.push(await insertOnce(spaceKey, row, as ?? null));
  }
  after(() => locateTrip(spaceKey, trip.id));
  refresh();
  return done;
}
