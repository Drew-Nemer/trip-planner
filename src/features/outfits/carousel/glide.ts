/**
 * How the carousel moves, in numbers. Where it is, is one number: 2 is the
 * third look in the middle, 2.5 is halfway to the fourth.
 */

/** How long it takes to reach the next look once it is let go. */
export const GLIDE_MS = 260;
/** The fade that takes its place on a jump, or when less motion is asked. */
export const FADE_MS = 120;
/** Let go past this much of the way, it goes on. */
const PART = 1 / 3;
/** Or with this speed, in pixels per millisecond: a short, easy flick. */
const FLICK = 0.3;

const between = (low: number, value: number, high: number) =>
  Math.min(high, Math.max(low, value));

/**
 * How a look stands when it is `d` looks from the middle: across in steps to
 * the first neighbour, up as a part of her height, and how large. She is
 * whole in the middle, the neighbours are smaller and a little higher up.
 */
export function poseAt(d: number) {
  const far = Math.abs(d);
  const near = Math.min(far, 1);
  const beyond = between(0, far - 1, 1);
  const rest = Math.max(0, far - 2);
  return {
    across: Math.sign(d) * (near + 0.78 * beyond + rest),
    up: 0.115 * near + 0.069 * beyond,
    scale: 1 - 0.32 * near - 0.11 * beyond,
    opacity: between(0, 3 - far, 1),
  };
}

/** Past the first or the last look it pulls three times as heavily. */
export function heldBack(at: number, last: number): number {
  if (at < 0) return at / 3;
  return at > last ? last + (at - last) / 3 : at;
}

/** Where it comes to rest when it is let go at `at`, having started at `from`. */
export function restAt(
  from: number,
  at: number,
  /** In pixels per millisecond, more than 0 toward the next look. */
  speed: number,
  last: number,
): number {
  const gone = at - from;
  const flicked =
    Math.abs(speed) > FLICK && Math.sign(speed) === Math.sign(gone);
  const goes = flicked || Math.abs(gone) > PART;
  return between(0, goes ? from + Math.sign(gone) : from, last);
}

/** How fast it sets off after a press: three times its average speed. */
const AT_ONCE = 3;

/**
 * How fast it sets off when a finger lets it go, so that it goes on at the
 * speed of the finger instead of jumping ahead of it.
 */
export function startAfter(
  /** In looks per millisecond, in either direction. */
  speed: number,
  /** How many looks it still has to go. */
  way: number,
): number {
  return way === 0 ? AT_ONCE : between(1, (speed * GLIDE_MS) / way, AT_ONCE);
}

/** Quick to answer and soft to arrive. */
export const eased = (part: number, start = AT_ONCE) =>
  part * (start * (1 - part) ** 2 + part * (3 - 2 * part));
