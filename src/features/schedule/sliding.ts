/** Where the days side by side come to rest when a finger slides them. */

/** Before this, nobody can tell a swipe from a tap. A held plan waits as far. */
const DECIDES_PX = 10;
/** From this speed on the finger was still on its way, in pixels a millisecond. */
const FLICK_SPEED = 0.1;
/** A flick goes on for this long at the speed it was let go with. */
const FLICK_MS = 300;

/** What the first movement of a finger is about: other days, or other hours. */
export function wayOf(dx: number, dy: number): "wait" | "days" | "hours" {
  if (Math.hypot(dx, dy) <= DECIDES_PX) return "wait";
  return Math.abs(dx) > Math.abs(dy) ? "days" : "hours";
}

/**
 * Which day comes to rest at the left, counted from 0: the nearest one, or
 * after a flick the one it would get to, and at least the next one that way.
 */
export function dayAtRest({
  left,
  speed,
  width,
  last,
}: {
  /** How far the days have been slid, in pixels. */
  left: number;
  /** How fast they go by as the finger lets go, back being less than 0. */
  speed: number;
  /** Of one day. */
  width: number;
  /** The last day that can be at the left. */
  last: number;
}): number {
  const now = left / width;
  let day = Math.round(now);
  if (Math.abs(speed) >= FLICK_SPEED) {
    const gets = Math.round((left + speed * FLICK_MS) / width);
    day =
      speed > 0
        ? Math.max(gets, Math.ceil(now))
        : Math.min(gets, Math.floor(now));
  }
  return Math.min(Math.max(day, 0), last);
}
