import "server-only";

import { db, unwrap } from "@/lib/db";
import { routes } from "@/lib/routes";

/**
 * Where a check of her Gmail came from: the trip, with the plan open again
 * that the booking was looked for, if it was about one.
 */
export async function wayBack({
  spaceKey,
  tripId,
  planId,
}: {
  spaceKey: string;
  tripId: string;
  planId?: string;
}): Promise<string> {
  const trip = routes.trip(spaceKey, tripId);
  if (!planId) return trip;
  const [plan] = unwrap(
    await db(spaceKey).from("activities").select("day").eq("id", planId),
  );
  return plan ? `${trip}?day=${plan.day}#plan-${planId}` : trip;
}
