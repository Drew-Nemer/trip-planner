/**
 * Reading a finger that drags across a row: is it a swipe to tick the row,
 * or the start of an ordinary scroll? Kept apart from the component so the
 * numbers can be tested.
 */

/** How far a finger moves before the row decides what the gesture is. */
const SLOP = 10;
/** How far right a row must be pulled for letting go to tick it. */
export const SWIPE_TO_TICK = 72;
/** The row never slides further than this. */
const FURTHEST = 128;

export type SwipeRead = "undecided" | "swipe" | "scroll";

/** Mostly sideways and to the right is a swipe; anything else scrolls. */
export function readSwipe(dx: number, dy: number): SwipeRead {
  if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return "undecided";
  return dx > 0 && Math.abs(dx) > Math.abs(dy) * 1.5 ? "swipe" : "scroll";
}

/**
 * How far the row follows the finger: one to one up to the point where it
 * would tick, then more and more reluctantly, so the point can be felt.
 */
export function pull(dx: number): number {
  if (dx <= 0) return 0;
  if (dx <= SWIPE_TO_TICK) return dx;
  return Math.min(FURTHEST, SWIPE_TO_TICK + (dx - SWIPE_TO_TICK) / 3);
}
