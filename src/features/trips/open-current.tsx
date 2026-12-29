"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useTripHome } from "@/features/navigation/trip-place";
import type { Trip } from "@/lib/database.types";

/** Whether the app has gone to a trip by itself since it was opened. */
let opened = false;

/** Opened from the home screen, on this page, and not only loaded again. */
function justOpened(): boolean {
  const onHomeScreen =
    matchMedia("(display-mode: standalone)").matches ||
    // An iPhone says it its own way.
    (navigator as { standalone?: boolean }).standalone === true;
  const [load] = performance.getEntriesByType("navigation");
  return (
    onHomeScreen &&
    load instanceof PerformanceNavigationTiming &&
    load.type === "navigate" &&
    new URL(load.name).pathname === location.pathname
  );
}

/**
 * Saves a tap on the way out of the door: opened from the home screen, the
 * app goes straight to the trip that is on, or to the only one there is.
 * After that this page is only ever a page, however often it is visited.
 */
export function OpenCurrentTrip({
  spaceKey,
  trip,
}: {
  spaceKey: string;
  trip: Pick<Trip, "id" | "start_date" | "end_date">;
}) {
  const router = useRouter();
  const home = useTripHome(spaceKey, trip);
  useEffect(() => {
    if (opened) return;
    opened = true;
    if (justOpened()) router.replace(home);
  }, [router, home]);
  return null;
}
