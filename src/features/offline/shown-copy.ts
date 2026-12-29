import { useSyncExternalStore } from "react";
import { keptAs } from "@/features/support/saved-copy";

/**
 * The page that was opened may be the copy kept on this phone: the worker
 * hands that over when the app takes too long to answer. The copy says so on
 * its first tag, which is read here right away, before React gets to it.
 */
let madeAt: Date | null =
  typeof document === "undefined"
    ? null
    : readDate(document.documentElement.dataset.kept);

const pageNow = () =>
  keptAs(location.pathname, new URLSearchParams(location.search));

/** The page it is a copy of. The others are read from the app. */
const page = madeAt && pageNow();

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

/**
 * When the copy this app was opened on was made, or null once it has been
 * brought up to date. Until then it comes back when someone goes back to it.
 */
export const copyHeld = () => madeAt;

/** The same, or null while another page is on screen. */
export const copyShown = () => (page === pageNow() ? madeAt : null);

/** What was read last is on screen, and nothing older is left. */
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

/** The same for the page that is `open`, as `keptAs` names it. */
export function useCopyShown(open: string) {
  const held = useSyncExternalStore(subscribe, copyHeld, () => null);
  return page === open ? held : null;
}
