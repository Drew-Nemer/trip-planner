import { useSyncExternalStore } from "react";

/**
 * The page that was opened may be the copy kept on this phone: the worker
 * hands that over when the app takes too long to answer. The copy says so on
 * its first tag, which is read here right away, before React gets to it.
 */
let madeAt: Date | null =
  typeof document === "undefined"
    ? null
    : readDate(document.documentElement.dataset.kept);

const listeners = new Set<() => void>();

function readDate(text: string | undefined): Date | null {
  const date = new Date(text ?? "");
  return Number.isNaN(date.getTime()) ? null : date;
}

/** For how long a line that was too slow is taken to be slow. */
const STILL_SLOW_MS = 60_000;
const openedAsCopy = madeAt !== null;

/** Whether the app itself took too long just now, when this page was opened. */
export const wasSlow = () => openedAsCopy && performance.now() < STILL_SLOW_MS;

/** When the copy on screen was made, or null when it is the page itself. */
export const copyShown = () => madeAt;

/** The copy has been brought up to date, or another page took its place. */
export function endCopy() {
  if (!madeAt) return;
  madeAt = null;
  for (const notify of listeners) notify();
}

function subscribe(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export const useCopyShown = () =>
  useSyncExternalStore(subscribe, copyShown, () => null);
