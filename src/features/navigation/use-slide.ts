import { type PointerEvent, useRef, useState } from "react";

/** How far a finger moves before it is a slide and no longer a tap. */
const SLIDE_PX = 8;

/** Which of `count` equal columns lies under `x`: 0 is the middle of the first. */
export function columnAt(
  x: number,
  { left, width }: { left: number; width: number },
  count: number,
): number {
  const at = ((x - left) / width) * count - 0.5;
  return Math.min(Math.max(at, 0), count - 1);
}

/**
 * Sliding a finger along a row of equal columns. `slide` is where it is, in
 * columns, or null while there is none. Letting go picks the nearest one. A
 * tap stays a tap: the links in the row get it as usual.
 */
export function useSlide(count: number, onPick: (index: number) => void) {
  const start = useRef<number | null>(null);
  const [slide, setSlide] = useState<number | null>(null);
  const under = (event: PointerEvent<HTMLElement>) =>
    columnAt(event.clientX, event.currentTarget.getBoundingClientRect(), count);
  const stop = () => {
    start.current = null;
    setSlide(null);
  };
  return {
    slide,
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.isPrimary && event.button === 0) start.current = event.clientX;
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (start.current === null || !event.isPrimary) return;
      if (slide === null) {
        if (Math.abs(event.clientX - start.current) < SLIDE_PX) return;
        // From here on the row has the finger, so no link gets a click.
        event.currentTarget.setPointerCapture(event.pointerId);
      }
      setSlide(under(event));
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      if (slide !== null) onPick(Math.round(under(event)));
      stop();
    },
    onPointerCancel: stop,
  };
}
