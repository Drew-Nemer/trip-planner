"use client";

import { useCallback } from "react";

/** Two taps closer together than this are one double tap. */
const DOUBLE = 300;

/** When something was last tapped, wherever on the page that was. */
let last = 0;

/** Everything on the screen that a tap packs or takes out. */
const THINGS = "[data-thing] button";

/**
 * Packing a thing moves the next one under the finger, so the second half of
 * a double tap would pack that one too. It is ignored.
 *
 * With a keyboard, the thing just packed is gone from where it was, and the
 * keyboard would start again at the top of the page. It goes to the next one.
 */
export function useTap() {
  return useCallback((act: () => void) => {
    const now = performance.now();
    if (now - last < DOUBLE) return;
    last = now;

    const from = document.querySelector<HTMLElement>(":focus-visible");
    const things = [...document.querySelectorAll<HTMLElement>(THINGS)];
    const at = from ? things.indexOf(from) : -1;
    act();
    if (at < 0) return;
    requestAnimationFrame(() => {
      if (from?.isConnected) return;
      const next = [...things.slice(at + 1), ...things.slice(0, at).reverse()];
      next.find((thing) => thing.isConnected)?.focus();
    });
  }, []);
}
