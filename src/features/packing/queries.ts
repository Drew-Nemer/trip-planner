import "server-only";
import type { PackingItem } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";

export async function listPackingItems(
  spaceKey: string,
  tripId: string,
): Promise<PackingItem[]> {
  return unwrap(
    await db(spaceKey)
      .from("packing_items")
      .select("*")
      .eq("trip_id", tripId)
      .order("created_at"),
  );
}
