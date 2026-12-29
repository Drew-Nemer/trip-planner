import { type PointerEvent, useRef, useState } from "react";

/** How far a finger moves before it is a slide and no longer a tap. */
const SLIDE_PX = 8;
/** How far above or below the row a finger still counts as on it. */
const NEAR_PX = 40;

type Box = Pick<DOMRect, "left" | "right" | "top" | "bottom" | "width">;

/**
 * Where a finger is on a row of `count` equal columns: 0 is the middle of the
 * first. Null is off the row, which picks nothing.
 */
export function columnAt(
  { x, y }: { x: number; y: number },
  row: Box,
  count: number,
): number | null {
  const isNear =
    x > row.left - NEAR_PX &&
    x < row.right + NEAR_PX &&
    y > row.top - NEAR_PX &&
    y < row.bottom + NEAR_PX;
  if (!isNear) return null;
  const at = ((x - row.left) / row.width) * count - 0.5;
  return Math.min(Math.max(at, 0), count - 1);
}

/**
 * Sliding a finger along a row of equal columns. `slide` is where it is, in
 * columns, or null while there is none. Letting go picks the nearest one, and
 * off the row it picks nothing. A tap stays a tap: the links in the row get
 * it as usual.
 */
export function useSlide(count: number, onPick: (index: number) => void) {
  const start = useRef<number | null>(null);
  const isSliding = useRef(false);
  const [slide, setSlide] = useState<number | null>(null);
  const under = ({ clientX, clientY, currentTarget }: PointerEvent<Element>) =>
    columnAt(
      { x: clientX, y: clientY },
      currentTarget.getBoundingClientRect(),
      count,
    );
  const stop = () => {
    start.current = null;
    isSliding.current = false;
    setSlide(null);
  };
  return {
    slide,
    onPointerDown(event: PointerEvent<HTMLElement>) {
      if (event.isPrimary && event.button === 0) start.current = event.clientX;
    },
    onPointerMove(event: PointerEvent<HTMLElement>) {
      if (start.current === null || !event.isPrimary) return;
      if (!isSliding.current) {
        if (Math.abs(event.clientX - start.current) < SLIDE_PX) return;
        // From here on the row has the finger, so no link gets a click.
        event.currentTarget.setPointerCapture(event.pointerId);
        isSliding.current = true;
      }
      setSlide(under(event));
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const at = isSliding.current ? under(event) : null;
      if (at !== null) onPick(Math.round(at));
      stop();
    },
    onPointerCancel: stop,
  };
}
