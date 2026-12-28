"use client";

import Link from "next/link";
import { type ComponentProps, useEffect, useSyncExternalStore } from "react";
import { tripHref } from "./trip-views";

/**
 * The view of a trip used last, kept on this device: a phone and a computer
 * are looked at differently, and no account is needed.
 */
const STORAGE_KEY = "trip-view";
const listeners = new Set<() => void>();

function read(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    // No storage in this browser: Trip opens its first view every time.
    return null;
  }
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  return () => listeners.delete(onChange);
}

/** Put on a page that is a view of the trip, so that Trip opens it next. */
export function KeepView({ view }: { view: string }) {
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, view);
    } catch {
      return;
    }
    for (const listener of listeners) listener();
  }, [view]);
  return null;
}

/** The address of a trip, in the view used last. */
export function useTripHref(spaceKey: string, tripId: string): string {
  const last = useSyncExternalStore(subscribe, read, () => null);
  return tripHref(spaceKey, tripId, last);
}

/** A link that opens a trip the way its reader likes to look at it. */
export function OpenTrip({
  spaceKey,
  tripId,
  ...link
}: Omit<ComponentProps<typeof Link>, "href"> & {
  spaceKey: string;
  tripId: string;
}) {
  return <Link {...link} href={useTripHref(spaceKey, tripId)} />;
}
