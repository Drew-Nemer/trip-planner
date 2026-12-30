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
    const aside = JSON.parse(text);
    return aside && typeof aside === "object" ? aside : {};
  } catch {
    return {};
  }
}

const kept = (tripId: string) => readStored("localStorage", keyOf(tripId));

/** As it is this moment, for what is not drawn from it. */
export const readAside = (tripId: string): Aside => parse(kept(tripId));

export function keepAside(tripId: string, aside: Aside) {
  store("localStorage", keyOf(tripId), JSON.stringify(aside));
  for (const listener of listeners) listener();
}

export function useAside(tripId: string): Aside {
  const text = useSyncExternalStore(
    subscribe,
    () => kept(tripId),
    () => null,
  );
  return useMemo(() => parse(text), [text]);
}
