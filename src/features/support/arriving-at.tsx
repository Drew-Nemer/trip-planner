"use client";

import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

/**
 * Picks the outline of the page that is on its way, by its address. The
 * household's loading screen stands in for all of its pages until the trip's
 * own frame is there, and a list of trips would announce the wrong one.
 */
export function ArrivingAt({
  trips,
  beside,
  days,
  areas,
  pages,
}: {
  trips: ReactNode;
  /** The pages beside the trips, such as the profile. */
  beside: Record<string, ReactNode>;
  days: ReactNode;
  /** The pages of a trip that look like none of the others. */
  areas: Record<string, ReactNode>;
  /** What the rest of a trip's pages have in common. */
  pages: ReactNode;
}) {
  const [, , , inside, , area] = usePathname().split("/");
  if (inside !== "t") return beside[inside] ?? trips;
  if (!area) return days;
  return areas[area] ?? pages;
}
