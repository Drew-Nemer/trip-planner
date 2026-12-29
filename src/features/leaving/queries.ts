import "server-only";
import type { LeavingTick } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";

/** Everything ticked off on the trip's days of leaving. */
export async function listLeavingTicks(
  spaceKey: string,
  tripId: string,
): Promise<LeavingTick[]> {
  return unwrap(
    await db(spaceKey)
      .from("leaving_ticks")
      .select("*")
      .eq("trip_id", tripId)
      .order("created_at"),
  );
}
