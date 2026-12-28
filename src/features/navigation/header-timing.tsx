"use client";

import { usePathname } from "next/navigation";
import { TripTiming } from "@/features/trips/trip-timing";

/**
 * "In 4 days" beside the trip's dates. Left out on the Overview, whose
 * headline is the countdown itself: saying it once is enough.
 */
export function HeaderTiming({ start, end }: { start: string; end: string }) {
  const pathname = usePathname();
  if (pathname.endsWith("/overview")) return null;
  return <TripTiming start={start} end={end} />;
}
