"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import type { Scene } from "@/features/pictures/scenery";

/** What this device knows about a trip without asking for it. */
export type Seen = {
  name: string;
  scene?: Scene;
  start_date?: string;
  end_date?: string;
};

const storedAs = (tripId: string) => `seen-trip-${tripId}`;
const subscribe = () => () => {};
const read = (stored: string | null): Seen | null =>
  stored ? JSON.parse(stored) : null;

/**
 * Remembers a trip's name, dates and scenery on this device. A page that is
 * still loading or went wrong can't ask for them, and still belongs to the
 * trip. Not every page knows all of it, and what one leaves out stays.
 */
export function RememberTrip({
  tripId,
  name,
  scene,
  start_date,
  end_date,
}: Seen & { tripId: string }) {
  useEffect(() => {
    try {
      const before = read(localStorage.getItem(storedAs(tripId)));
      const seen: Seen = {
        name,
        scene: scene ?? before?.scene,
        start_date: start_date ?? before?.start_date,
        end_date: end_date ?? before?.end_date,
      };
      localStorage.setItem(storedAs(tripId), JSON.stringify(seen));
    } catch {
      // A full or blocked storage only costs those pages their scenery.
    }
  }, [tripId, name, scene, start_date, end_date]);
  return null;
}

/** The trip as last seen on this device, or null. */
export function useSeenTrip(tripId: string | undefined): Seen | null {
  const stored = useSyncExternalStore(
    subscribe,
    () => (tripId ? localStorage.getItem(storedAs(tripId)) : null),
    () => null,
  );
  return useMemo(() => read(stored), [stored]);
}
