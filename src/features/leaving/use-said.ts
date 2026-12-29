"use client";

import { useMemo, useSyncExternalStore } from "react";
import { newsFor } from "@/features/offline/box";
import { keptTaps } from "./kept-taps";
import type { Said } from "./steps";
import { isReach, withReaches } from "./taps";

/**
 * How far they said they were with the trip's plans: as the page has it, with
 * what was said on this phone since over it.
 */
export function useSaid({
  spaceKey,
  tripId,
  readAt,
  said,
}: {
  spaceKey: string;
  tripId: string;
  /** When the page was read, by the app's clock. */
  readAt: string;
  said: Said[];
}): Said[] {
  const box = useSyncExternalStore(
    keptTaps.follow,
    () => keptTaps.of(spaceKey),
    keptTaps.none,
  );
  return useMemo(
    () =>
      withReaches(
        said,
        newsFor(box, readAt)
          .filter(isReach)
          .filter((reach) => reach.tripId === tripId),
      ),
    [box, readAt, said, tripId],
  );
}
