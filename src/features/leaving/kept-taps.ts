import { outbox } from "@/features/offline/outbox";
import { isTap, type Reach, reachOf } from "./taps";

/** The taps made at checkout on this phone, sent on when there is signal. */
export const keptTaps = outbox({
  name: "leaving",
  path: "leaving",
  isValue: isTap,
});

/**
 * Says, or takes back, that they are checked in, checked out or at a plan. It
 * shows at once on every page that asks `useSaid`, and works without signal.
 * For a stay the day is its first one for "check-in" and its last one for
 * "check-out"; for anything else it is the plan's day.
 */
export const sayReached = (spaceKey: string, tripId: string, reach: Reach) =>
  keptTaps.put(spaceKey, reachOf(tripId, reach));
