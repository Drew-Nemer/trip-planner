import type { Point } from "./route";

/**
 * Looking down at the road from a hill. What is further away gets a little
 * smaller, but never below `LEAST`, however long the trip is.
 */
export type Hill = {
  /** The middle of the screen, and where the front row stands on it. */
  middle: number;
  foot: number;
  /** How far ahead she has scrolled. */
  from: number;
  /** After how many pixels things have done most of their shrinking. */
  ease: number;
};

export type Seen = Point & { scale: number };

export const LEAST = 0.82;

export function see({ middle, foot, from, ease }: Hill, at: Point): Seen {
  const ahead = at.y - from;
  if (ahead <= 0) return { x: middle + at.x, y: foot - ahead, scale: 1 };
  const near = Math.exp(-ahead / ease);
  const scale = LEAST + (1 - LEAST) * near;
  return {
    x: middle + at.x * scale,
    // The sum of all the shrinking on the way there.
    y: foot - LEAST * ahead - (1 - LEAST) * ease * (1 - near),
    scale,
  };
}

/** The place on the ground under a place on the screen. */
export function under(hill: Hill, { x, y }: Point): Point {
  let [low, high] = [hill.from - 2000, hill.from + 6000];
  for (let i = 0; i < 40; i += 1) {
    const middle = (low + high) / 2;
    if (see(hill, { x: 0, y: middle }).y > y) low = middle;
    else high = middle;
  }
  const { scale } = see(hill, { x: 0, y: low });
  return { x: (x - hill.middle) / scale, y: low };
}

/**
 * Which day the board names, by how far down the screen their signs stand:
 * the first whose row one cannot read yet. Once the last sign is in sight there
 * is nothing left to point to, and the board would only stand in front of it.
 */
export function namedNext(
  signs: number[],
  { read, seen }: { read: number; seen: number },
): number {
  const last = signs.at(-1);
  if (last === undefined || last <= seen) return -1;
  return signs.findIndex((y) => y > read);
}

export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
/** From 0 at `from` to 1 at `to`, and no further. */
export const share = (value: number, from: number, to: number) =>
  clamp((value - from) / (to - from), 0, 1);
