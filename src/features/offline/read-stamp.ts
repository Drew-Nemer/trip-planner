import "server-only";
import { createHash } from "node:crypto";
import type { Database } from "@/lib/database.types";
import { db, unwrapRow } from "@/lib/db";

type Tables = keyof Database["public"]["Tables"];

/** What no page of a trip shows. */
type Unseen =
  | "spaces"
  | "space_accounts"
  | "space_snapshots"
  | "push_devices"
  | "reminders";

/**
 * Everything the pages are made of, and which parts of it count. A new table
 * has to be named here or above, or this file no longer compiles: a change in
 * it would otherwise not reach the other phone for some minutes.
 */
const SEEN: Record<Exclude<Tables, Unseen>, string> = {
  people: "*",
  trips: "*",
  stops: "*",
  activities: "*",
  // The shapes of roads are for the map alone, and they add up.
  travel_legs: "origin, destination, minutes, meters",
  quiet_checks: "*",
  packing_items: "*",
  bags: "*",
  trip_bags: "*",
  leaving_ticks: "*",
  todos: "*",
  outfits: "*",
  outfit_items: "*",
  outfit_activities: "*",
  pets: "*",
  pet_items: "*",
  trip_pets: "*",
  trip_pet_checks: "*",
  // Never the pictures themselves.
  plan_photos: "activity_id, kind, changed_at, left_at",
};

/**
 * Tables that hang on a trip, not on the household itself. Photos do not: they
 * outlive a deleted trip, so that it can come back with them.
 */
const ON_TRIP = new Set<string>([
  "stops",
  "activities",
  "quiet_checks",
  "packing_items",
  "trip_bags",
  "leaving_ticks",
  "todos",
  "outfits",
  "trip_pets",
  "trip_pet_checks",
]);

const parts = (onTrip: boolean) =>
  Object.entries(SEEN)
    .filter(([table]) => table !== "trips" && ON_TRIP.has(table) === onTrip)
    .map(([table, columns]) => `${table}(${columns})`)
    .join(", ");

/** The whole household in one question, so it is asked of one moment. */
const HOUSEHOLD = `*, ${parts(false)}, trips(*, ${parts(true)})`;

/**
 * Says what the household looks like now in a few letters, so a phone can
 * tell whether it is up to date without fetching a page. A new release
 * counts as a change, because the pages it makes differ.
 */
export async function readStamp(spaceKey: string): Promise<string> {
  const household = unwrapRow(
    await db(spaceKey).from("spaces").select(HOUSEHOLD).single(),
  );
  return createHash("sha256")
    .update(process.env.NEXT_PUBLIC_APP_VERSION ?? "")
    .update(JSON.stringify(household))
    .digest("base64url")
    .slice(0, 16);
}
