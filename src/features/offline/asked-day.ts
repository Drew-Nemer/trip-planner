"use client";

import { useSearchParams } from "next/navigation";
import { useSyncExternalStore } from "react";
import { readDay } from "@/features/navigation/trip-views";

const still = () => () => {};

/**
 * Whether the page is past its first drawing. That one has to be the server's,
 * or React draws it all anew.
 */
export function useIsTakenOver(): boolean {
  return useSyncExternalStore(
    still,
    () => true,
    () => false,
  );
}

/**
 * The day the address asks for. The server says so too, in `said`, but a page
 * opened from its saved copy may have been drawn for no day at all: one copy
 * stands in for every day. So the address has the last word.
 */
export function useAskedDay(said: string | undefined): string | undefined {
  const inAddress = readDay(useSearchParams().get("day"));
  const isTakenOver = useIsTakenOver();
  return (isTakenOver && inAddress) || said;
}
