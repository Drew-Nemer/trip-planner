"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { tellWorker } from "@/features/support/underway";
import { routes } from "@/lib/routes";

export const LAST_SPACE = "last-space";
const subscribe = () => () => {};

/** The space last opened on this device, or null. */
export function useLastSpace(): string | null {
  return useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(LAST_SPACE),
    () => null,
  );
}

/** On the landing page, a way back into the space last opened on this device. */
export function ResumeLink() {
  const spaceKey = useLastSpace();
  if (!spaceKey) return null;
  return <Link href={routes.space(spaceKey)}>Back to your trips</Link>;
}

/** Remembers the open space so the landing page can link back to it. */
export function RememberSpace({ spaceKey }: { spaceKey: string }) {
  useEffect(() => {
    localStorage.setItem(LAST_SPACE, spaceKey);
  }, [spaceKey]);
  return null;
}

/**
 * Stops offering a space whose link no longer opens anything, and throws away
 * the pages of it that were kept here.
 */
export function ForgetSpace({ spaceKey }: { spaceKey: string }) {
  useEffect(() => {
    if (localStorage.getItem(LAST_SPACE) === spaceKey) {
      localStorage.removeItem(LAST_SPACE);
    }
    tellWorker({ type: "forget", household: routes.space(spaceKey) });
  }, [spaceKey]);
  return null;
}
