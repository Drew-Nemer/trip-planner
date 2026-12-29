"use client";

import { useMemo, useSyncExternalStore } from "react";
import { readStored, store } from "@/features/navigation/storage";
import type { Aside } from "./needs";

/**
 * What was put off with "Later", for each trip, on this device. Tomorrow it
 * no longer counts, so nothing has to clear it.
 */
const keyOf = (tripId: string) => `needs-later:${tripId}`;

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

function parse(text: string | null): Aside {
  if (!text) return {};
  try {
    const kept = JSON.parse(text);
    return kept && typeof kept === "object" ? kept : {};
  } catch {
    return {};
  }
}

export function keepAside(tripId: string, aside: Aside) {
  store("localStorage", keyOf(tripId), JSON.stringify(aside));
  for (const listener of listeners) listener();
}

export function useAside(tripId: string): Aside {
  const text = useSyncExternalStore(
    subscribe,
    () => readStored("localStorage", keyOf(tripId)),
    () => null,
  );
  return useMemo(() => parse(text), [text]);
}
