import "server-only";
import { visitorNow } from "@/lib/visitor-clock";
import { homePlace, type TripSpan, tripHref } from "./trip-views";

/**
 * Where a trip opens for someone who has not looked at it on this device,
 * the same as from the list of trips: all of it, or today while it is on.
 */
export async function tripHome(
  spaceKey: string,
  trip: TripSpan,
): Promise<string> {
  const now = await visitorNow();
  const today = now?.slice(0, 10) ?? null;
  return tripHref(spaceKey, trip.id, homePlace(trip, today, "path"));
}
