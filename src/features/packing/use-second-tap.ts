"use client";

import { useRef, useState } from "react";
import { secondTaps } from "./second-tap";

/**
 * For a row that moves up when something is taken from it. Spread `watch` on
 * what is around the row, ask `isAgain` before acting on a tap, and say
 * `changed` when it did something. Keys are never held back.
 */
export function useSecondTap() {
  const [taps] = useState(() => secondTaps());
  const pressed = useRef({ x: 0, y: 0 });
  const again = useRef(false);
  return {
    watch: {
      onPointerDownCapture: ({
        clientX: x,
        clientY: y,
      }: React.PointerEvent) => {
        pressed.current = { x, y };
        again.current = taps.isAgain(pressed.current);
      },
      onKeyDownCapture: () => {
        again.current = false;
      },
    },
    isAgain: () => again.current,
    changed: () => {
      const { seen } = taps.changed(pressed.current);
      requestAnimationFrame(() => requestAnimationFrame(seen));
    },
  };
}
