"use client";

import { useSyncExternalStore } from "react";

/** Less than this is a browser's own bar, not a keyboard. */
const KEYBOARD = 120;

/**
 * Whether something as high as a keyboard lies over the page. How far the page
 * was pushed up for it doesn't count: the keyboard is there all the same.
 */
export function isCovered(
  page: number,
  seen: { height: number; scale: number } | null | undefined,
): boolean {
  // Zoomed in with two fingers, less is seen for another reason.
  return !!seen && seen.scale < 1.05 && page - seen.height > KEYBOARD;
}

/** Not a tick, a slider or a list to choose from. */
const isTypedIn = (at: Element | null) =>
  (at instanceof HTMLInputElement ||
    at instanceof HTMLTextAreaElement ||
    (at instanceof HTMLElement && at.isContentEditable)) &&
  at.matches(":read-write");

/**
 * Read afresh each time and never remembered, so it can't get stuck. Both have
 * to hold, so the first of the two to end is enough: a field can keep the
 * cursor without a keyboard, and the height can lag behind.
 */
const isUp = () =>
  isTypedIn(document.activeElement) &&
  isCovered(
    Math.max(window.innerHeight, document.documentElement.clientHeight),
    window.visualViewport,
  );

function listen(look: () => void) {
  const stop = new AbortController();
  const { signal } = stop;
  window.visualViewport?.addEventListener("resize", look, { signal });
  window.visualViewport?.addEventListener("scroll", look, { signal });
  for (const event of ["focusin", "focusout", "resize", "pageshow"]) {
    window.addEventListener(event, look, { signal });
  }
  document.addEventListener("visibilitychange", look, { signal });
  // A field that is taken off the page says nothing. The next touch does.
  window.addEventListener("pointerdown", look, { signal, capture: true });
  return () => stop.abort();
}

/**
 * Whether a phone's keyboard is up, for what should make room for it.
 *
 *     const isTyping = useKeyboardUp();
 */
export const useKeyboardUp = () =>
  useSyncExternalStore(listen, isUp, () => false);
