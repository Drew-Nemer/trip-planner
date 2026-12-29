"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { Leg } from "@/features/packing/leg";
import { followTicks, noTicks, tick, ticksOf } from "./tick-store";

/**
 * The ticks made on this phone, and the one way to make them. A tick shows at
 * once and is sent behind it, so it never fails and never flips back.
 */
export function useTicks(spaceKey: string | undefined) {
  const ticks = useSyncExternalStore(
    followTicks,
    () => (spaceKey ? ticksOf(spaceKey) : noTicks()),
    noTicks,
  );
  const make = useCallback(
    (itemIds: string[], packed: boolean, leg: Leg = "out") => {
      if (spaceKey) tick(spaceKey, itemIds, packed, leg);
    },
    [spaceKey],
  );
  return { ticks, tick: make };
}
