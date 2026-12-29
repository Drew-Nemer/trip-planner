"use client";

import { useMemo } from "react";
import { useNow } from "@/components/use-now";
import { stampOf } from "@/features/itinerary/over";
import type { Stamp } from "@/lib/clock";
import { type DayFacts, type Where, whereInDay } from "./where";

/**
 * Where we are in the day, by this device's clock and kept current. Null
 * while the time is not known: pass `visitorNow()` to draw it at once.
 */
export function useWhere(
  { trip, plans, timings }: DayFacts,
  nowOnServer: Stamp | null = null,
): (Where & { now: Stamp }) | null {
  const clock = useNow(nowOnServer);
  return useMemo(() => {
    if (!clock) return null;
    const now = stampOf(clock);
    return { ...whereInDay({ trip, plans, timings, now }), now };
  }, [clock, trip, plans, timings]);
}
