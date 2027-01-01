"use client";

import { useState } from "react";
import { usePacking } from "../selection";
import { placesIn } from "./places";

/**
 * What lies in the tray while things are tapped one after the other. What lay
 * there keeps its place, also when it was just taken out, and what goes in
 * lies behind it in the order it came. Once she stops, everything is there.
 */
export function usePlaces(
  /** As it lay before this run of taps. */
  laid: string[],
  /** As it is. */
  now: string[],
  { arePiles = false } = {},
): string[] {
  const { isResting } = usePacking();
  const [before, setBefore] = useState<string[]>([]);
  const came = isResting
    ? [...new Set([...before, ...now])].filter((key) => !laid.includes(key))
    : [];
  if (came.length !== before.length) setBefore(came);
  return placesIn(laid, came, arePiles);
}
