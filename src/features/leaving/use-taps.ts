"use client";

import { useMemo, useSyncExternalStore } from "react";
import { newsFor } from "@/features/offline/box";
import { withTicks } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import type { PackingItem } from "@/lib/database.types";
import { applied, type LeavingChange, type LeavingState } from "./change";
import type { LeavingDay } from "./check";
import { keptTaps, sayReached } from "./kept-taps";
import type { Said } from "./steps";
import { changeOf, isReach, type Reach, tapsOf } from "./taps";
import { useSaid } from "./use-said";

/** Packing's ticks for the way home, over what the page has. */
function withHomeTicks(
  items: PackingItem[],
  ticks: ReturnType<typeof useTicks>["ticks"],
): PackingItem[] {
  const before = items.map((item) => ({ ...item, packed: item.home !== null }));
  const after = withTicks(before, ticks, "home");
  return items.map((item, n) =>
    after[n].packed === before[n].packed
      ? item
      : { ...item, home: after[n].packed ? "packed" : null },
  );
}

/**
 * The check as it stands on this phone: as the page has it, with the taps made
 * here over it, and the ticks made in Packing. A tap shows at once and is sent
 * behind it, so it never fails and never flips back.
 */
export function useTaps({
  spaceKey,
  tripId,
  leaving: { day, kind },
  readAt,
  state: saved,
  said: savedSaid,
}: {
  spaceKey: string;
  tripId: string;
  leaving: LeavingDay;
  readAt: string;
  state: LeavingState;
  said: Said[];
}): {
  state: LeavingState;
  /** How far along the journey they said they were. */
  said: Said[];
  tap: (change: LeavingChange) => void;
  reach: (reach: Reach) => void;
} {
  const box = useSyncExternalStore(
    keptTaps.follow,
    () => keptTaps.of(spaceKey),
    keptTaps.none,
  );
  const { ticks } = useTicks(spaceKey);
  const said = useSaid({ spaceKey, tripId, readAt, said: savedSaid });
  const taps = useMemo(
    () =>
      newsFor(box, readAt).flatMap((tap) =>
        !isReach(tap) &&
        tap.tripId === tripId &&
        tap.day === day &&
        tap.kind === kind
          ? tap
          : [],
      ),
    [box, readAt, tripId, day, kind],
  );
  const state = useMemo(() => {
    const items =
      kind === "start"
        ? withTicks(saved.items, ticks, "out")
        : kind === "home"
          ? withHomeTicks(saved.items, ticks)
          : saved.items;
    return applied({ ...saved, items }, { day, kind }, changeOf(taps));
  }, [taps, ticks, saved, day, kind]);
  return {
    state,
    said,
    tap: (change) =>
      keptTaps.put(spaceKey, tapsOf(tripId, { day, kind }, change)),
    reach: (one) => sayReached(spaceKey, tripId, one),
  };
}
