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
  outfits,
  packing,
  board,
  days,
  pages,
}: Record<
  "trips" | "outfits" | "packing" | "board" | "days" | "pages",
  ReactNode
>) {
  const [, , , inside, , area] = usePathname().split("/");
  if (inside !== "t") return trips;
  if (area === "outfits") return outfits;
  if (area === "packing") return packing;
  if (area === "board") return board;
  if (!area) return days;
  return pages;
}
