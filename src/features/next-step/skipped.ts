"use client";

import { useMemo, useSyncExternalStore } from "react";
import { readStored, store } from "@/features/navigation/storage";

/**
 * The steps that were waved away, for each trip, on this device. The line on
 * the trip and the add panel write to the same list, so "not now" said to the
 * one is not asked again by the other.
 */
const keyOf = (tripId: string) => `steps-skipped:${tripId}`;

const listeners = new Set<() => void>();
function subscribe(changed: () => void) {
  listeners.add(changed);
  // Another window of the app put something off.
  window.addEventListener("storage", changed);
  return () => {
    listeners.delete(changed);
    window.removeEventListener("storage", changed);
  };
}

export function parseSkipped(text: string | null): string[] {
  try {
    const ids: unknown = JSON.parse(text ?? "[]");
    return Array.isArray(ids)
      ? ids.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    return [];
  }
}

const kept = (tripId: string) => readStored("localStorage", keyOf(tripId));

function keep(tripId: string, ids: string[]) {
  store("localStorage", keyOf(tripId), JSON.stringify(ids));
  for (const listener of listeners) listener();
}

/** Never asks these again on this trip. Gives back what undoes it. */
export function skipSteps(tripId: string, ids: string[]): () => void {
  const before = parseSkipped(kept(tripId));
  keep(tripId, [...new Set([...before, ...ids])]);
  return () => keep(tripId, before);
}

export const skipStep = (tripId: string, id: string) => skipSteps(tripId, [id]);

export function useSkipped(tripId: string): string[] {
  const text = useSyncExternalStore(
    subscribe,
    () => kept(tripId),
    () => null,
  );
  return useMemo(() => parseSkipped(text), [text]);
}
