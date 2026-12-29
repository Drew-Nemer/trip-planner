"use client";

import { useSyncExternalStore } from "react";

/** Today's date on this device, for code that runs outside of drawing. */
export function localToday(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

// An app left open overnight is about the new day once it is taken up again.
function subscribe(onChange: () => void) {
  document.addEventListener("visibilitychange", onChange);
  return () => document.removeEventListener("visibilitychange", onChange);
}

/**
 * Today's date on this device, or null while rendering on the server, which
 * does not know the traveller's time zone.
 */
export function useToday(): string | null {
  return useSyncExternalStore(subscribe, localToday, () => null);
}
