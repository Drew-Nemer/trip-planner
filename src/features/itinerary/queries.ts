import "server-only";
import type { Activity } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";

export async function listActivities(
  spaceKey: string,
  tripId: string,
): Promise<Activity[]> {
  return unwrap(
    await db(spaceKey)
      .from("activities")
      .select("*")
      .eq("trip_id", tripId)
      .order("day")
      .order("start_time", { nullsFirst: false }),
  );
}
