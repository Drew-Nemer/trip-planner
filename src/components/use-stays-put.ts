"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * Keeps the page where it is while something on it is saved. The answer to a
 * save draws the page anew, and Next takes it for another page when the
 * address was changed by `window.history` since the last one, or when the page
 * came from a saved copy made for a plainer address. Another page starts at its
 * top, so the first thing packed would send her there.
 *
 * For a page that writes in the address by itself. Going somewhere changes the
 * address, and is left alone.
 */
export function useStaysPut() {
  /** The address this page was last drawn for. */
  const drawnFor = useRef<string>(undefined);

  useLayoutEffect(() => {
    const { href } = window.location;
    const isSame = drawnFor.current === href;
    drawnFor.current = href;
    const height = window.scrollY;
    if (!isSame || height === 0) return;
    // Next scrolls after the parts inside it are done, in this same turn, so
    // putting it back before the turn ends is never seen.
    queueMicrotask(() => {
      if (window.scrollY === 0) window.scrollTo(0, height);
    });
  });

  // Left for another page, it stays in the document, hidden. Coming back is a
  // new start.
  useLayoutEffect(
    () => () => {
      drawnFor.current = undefined;
    },
    [],
  );
}
