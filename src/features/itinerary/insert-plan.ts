import "server-only";
import { stayNotes } from "@/features/add-plan/of-stay";
import { placeByAMeal } from "@/features/shelf/place";
import type { Point } from "@/features/travel/distance";
import type { Activity, Database, Trip } from "@/lib/database.types";
import { db, TAKEN, unwrap, unwrapRow } from "@/lib/db";
import { byTime } from "./days";
import type { ByAMeal } from "./loose-time";

/** A plan as it was typed, ready to save. */
export type TypedPlan = Pick<
  Activity,
  | "title"
  | "category"
  | "status"
  | "travel_mode"
  | "day"
  | "start_time"
  | "end_time"
  | "end_day"
  | "place_at"
> & {
  /** "At the lodge", "back home": no address of its own. */
  goes_to?: Activity["goes_to"];
  location?: string | null;
  /** Where the map has that address, when it was picked from the map. */
  point?: Point | null;
  on_shelf?: boolean;
  notes?: string | null;
  /** "after lunch": it stands beside that day's lunch. */
  beside?: Pick<ByAMeal, "meal" | "side" | "otherwise"> | null;
};

/** What was saved, and so what takes it back. */
export type Inserted =
  | { did: "added"; ids: string[] }
  /** The words gave a stay the time they leave. */
  | {
      did: "check-out";
      id: string;
      was: string | null;
      /** Its notes before, where something was said with it. */
      notes?: string | null;
    };

const clock = (time: string | null | undefined) => time?.slice(0, 5) ?? null;

type AsSaved = Pick<Activity, "title" | "day"> & {
  start_time?: string | null;
};

/** Whether a plan is still what was sent, so not one that was changed since. */
export const isAsSent = (there: AsSaved, sent: AsSaved) =>
  there.title === sent.title &&
  there.day === sent.day &&
  clock(there.start_time) === clock(sent.start_time);

type NewRow = Database["public"]["Tables"]["activities"]["Insert"];

/**
 * Puts a new plan in, and returns its id. Under an id made on the phone (see
 * `sendOnce`) it is saved once, however often it is sent.
 */
export async function insertOnce(
  spaceKey: string,
  plan: NewRow,
  as: string | null,
): Promise<string> {
  const client = db(spaceKey);
  const insert = (row: NewRow) =>
    client.from("activities").insert(row).select("id").single();
  const first = await insert({ ...plan, ...(as && { id: as }) });
  if (!as || first.error?.code !== TAKEN) return unwrapRow(first).id;
  const there = unwrap(
    await client
      .from("activities")
      .select("title, day, start_time")
      .eq("id", as)
      .maybeSingle(),
  );
  return there && isAsSent(there, plan) ? as : unwrapRow(await insert(plan)).id;
}

const CHECKING_OUT = /\bcheck(ing)?[\s-]*out\b/i;

/** Saves one typed plan, however and wherever it was typed. */
export async function insertPlan(
  spaceKey: string,
  trip: Pick<Trip, "id" | "space_id" | "end_date">,
  { beside, point, ...plan }: TypedPlan,
  /** The id it was sent under. */
  as: string | null = null,
): Promise<Inserted> {
  const client = db(spaceKey);
  const checkingOut = CHECKING_OUT.test(plan.title);
  // "Check out 11am" on the day a stay ends is that stay's check-out time,
  // not a second plan beside the line the stay already puts on that day.
  if (checkingOut && plan.start_time) {
    const ending = unwrap(
      await client
        .from("activities")
        .select("id, end_time, notes")
        .eq("trip_id", trip.id)
        .eq("category", "lodging")
        .eq("end_day", plan.day),
    );
    if (ending.length === 1) {
      const [{ id, end_time, notes }] = ending;
      const more = stayNotes(notes, plan.notes ?? null);
      unwrap(
        await client
          .from("activities")
          .update({ end_time: plan.start_time, ...more })
          .eq("id", id),
      );
      return {
        did: "check-out",
        id,
        was: end_time,
        ...(more.notes && { notes }),
      };
    }
  }
  const place_at = beside
    ? placeByAMeal(await inOrderOn(spaceKey, trip.id, plan.day), beside)
    : plan.place_at;
  const stays =
    plan.category === "lodging" &&
    !checkingOut &&
    plan.end_day !== null &&
    plan.end_day > plan.day;
  const id = await insertOnce(
    spaceKey,
    {
      ...plan,
      ...(point && plan.location && { ...point, located_as: plan.location }),
      place_at,
      end_day: stays ? plan.end_day : null,
      trip_id: trip.id,
      space_id: trip.space_id,
    },
    as,
  );
  return { did: "added", ids: [id] };
}

/** A day's plans in the order they stand, without its maybes. */
async function inOrderOn(spaceKey: string, tripId: string, day: string) {
  return unwrap(
    await db(spaceKey)
      .from("activities")
      .select("*")
      .eq("trip_id", tripId)
      .eq("day", day)
      .eq("on_shelf", false),
  )
    .filter(({ status }) => status !== "idea" && status !== "skipped")
    .sort(byTime);
}
