import "server-only";
import type { Bag, PackingItem } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";
import { asPacked, type BagOnTrip } from "./bags";
import { withWearing } from "./wearing";
import { listWearing } from "./worn-there";

export async function listPackingItems(
  spaceKey: string,
  tripId: string,
): Promise<PackingItem[]> {
  const [items, worn] = await Promise.all([
    db(spaceKey)
      .from("packing_items")
      .select("*")
      .eq("trip_id", tripId)
      // Things added in one go share a time, and must not change places.
      .order("created_at")
      .order("id")
      .then(unwrap),
    listWearing(spaceKey, tripId),
  ]);
  return withWearing(items, worn);
}

/** Just enough of a trip's things to count them. */
export async function listTicks(
  spaceKey: string,
  tripId: string,
): Promise<
  Pick<
    PackingItem,
    | "id"
    | "quantity"
    | "bag_id"
    | "packed"
    | "packed_at"
    | "home"
    | "home_at"
    | "wearing"
  >[]
> {
  const [ticks, worn] = await Promise.all([
    db(spaceKey)
      .from("packing_items")
      .select("id, quantity, bag_id, packed, packed_at, home, home_at")
      .eq("trip_id", tripId)
      .then(unwrap),
    listWearing(spaceKey, tripId),
  ]);
  return withWearing(ticks, worn);
}

/** Every bag the household has saved, with how many trips each has been on. */
export async function listHouseholdBags(
  spaceKey: string,
): Promise<(Bag & { trips: number })[]> {
  const client = db(spaceKey);
  const [saved, used] = await Promise.all([
    client.from("bags").select("*").order("created_at"),
    client.from("trip_bags").select("bag_id"),
  ]);
  const uses = unwrap(used);
  return unwrap(saved).map((bag) => ({
    ...bag,
    trips: uses.filter((use) => use.bag_id === bag.id).length,
  }));
}

/**
 * Every bag the household has saved, and which of them are coming on this
 * trip, and in which other bag. A bag lives on between trips; a trip only says
 * which ones it takes.
 */
export async function listBags(
  spaceKey: string,
  tripId: string,
): Promise<{ saved: Bag[]; onTrip: BagOnTrip[] }> {
  const client = db(spaceKey);
  const [saved, coming] = await Promise.all([
    client.from("bags").select("*").order("created_at"),
    client.from("trip_bags").select("bag_id, inside").eq("trip_id", tripId),
  ]);
  const bags = unwrap(saved);
  return { saved: bags, onTrip: asPacked(bags, unwrap(coming)) };
}
