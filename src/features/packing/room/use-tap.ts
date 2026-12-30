"use client";

import { useCallback } from "react";

/** Everything on the screen that a tap packs or takes out. */
const THINGS = "[data-thing] button";

/**
 * With a keyboard, the thing just packed is gone from where it was, and the
 * keyboard would start again at the top of the page. It goes to the next one.
 *
 * How quickly taps follow each other is no matter here: see `secondTaps` for
 * the one that is a double tap. Whoever ticks off a row in a hurry means each.
 */
export function useTap() {
  return useCallback((act: () => void) => {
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
