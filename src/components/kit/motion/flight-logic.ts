/**
 * The arithmetic behind picking, swapping and packing: how a garment swings,
 * where it lands, and the path it flies. Kept apart from the screen so it can
 * be tested without a browser.
 */

import type { Box } from "./logic";

export type Point = { x: number; y: number };
export type Size = { width: number; height: number };

export const middleOf = (box: Box): Point => ({
  x: (box.left + box.right) / 2,
  y: (box.top + box.bottom) / 2,
});

/**
 * The size a drawing has inside a box when all of it shows, the way an SVG
 * fits itself. `aspect` is its width divided by its height.
 */
export function fitIn(box: Box, aspect: number): Size {
  const width = box.right - box.left;
  const height = box.bottom - box.top;
  if (!(aspect > 0) || !Number.isFinite(aspect)) return { width, height };
  const fitted = Math.min(width, height * aspect);
  return { width: fitted, height: fitted / aspect };
}

/**
 * How a copy in the hand has to move and grow so that the drawing in it lies
 * exactly on a spot. `drawing` is the drawing's place inside the copy, and
 * the copy grows about the point where the finger holds it.
 */
export function landOn(
  spot: Box,
  drawing: Box,
  held: Point,
  aspect: number,
): { x: number; y: number; scale: number } {
  const from = fitIn(drawing, aspect);
  const scale = from.width > 0 ? fitIn(spot, aspect).width / from.width : 1;
  const middle = middleOf(drawing);
  const to = middleOf(spot);
  return {
    x: to.x - held.x - (middle.x - held.x) * scale,
    y: to.y - held.y - (middle.y - held.y) * scale,
    scale,
  };
}

// ── The swing ─────────────────────────────────────────────────────────────

export type Swing = { angle: number; speed: number };
export const STILL: Swing = { angle: 0, speed: 0 };

/** The furthest a garment leans while it is carried, in degrees. */
export const MOST_LEAN = 13;
/** Pixels a millisecond at which it leans about three quarters of that. */
const FAST = 1;
/** How quickly it swings, and how soon that dies down. */
const PULL = 15;
const DRAG = 0.36;

/**
 * One moment of a garment hanging from the hand: it trails behind while the
 * hand moves sideways, and swings past the middle once or twice when the hand
 * stops. `across` is the hand's speed in pixels a millisecond.
 */
export function swingOn(swing: Swing, across: number, ms: number): Swing {
  const leaning = MOST_LEAN * Math.tanh(across / FAST);
  let { angle, speed } = swing;
  // Small, even steps, so a slow phone swings the same way as a fast one.
  for (let left = Math.min(ms, 64); left > 0; left -= 8) {
    const t = Math.min(left, 8) / 1000;
    speed += (PULL * PULL * (leaning - angle) - 2 * DRAG * PULL * speed) * t;
    angle += speed * t;
  }
  return { angle, speed };
}

/** Whether it hangs still enough to stop working it out. */
export const hangsStill = ({ angle, speed }: Swing) =>
  Math.abs(angle) < 0.15 && Math.abs(speed) < 3;

// ── Letting go ────────────────────────────────────────────────────────────

/** Pixels a millisecond above which letting go is a throw, not a placing. */
const THROW = 0.5;

/**
 * Whether a piece was flung away from the spot it would settle on. It then
 * goes where it was flung, instead of gliding back to the spot first.
 */
export function flungAway(at: Point, spot: Point, speed: Point): boolean {
  if (Math.hypot(speed.x, speed.y) < THROW) return false;
  return (spot.x - at.x) * speed.x + (spot.y - at.y) * speed.y < 0;
}

/**
 * How far a piece that is held fast gives when it is pulled: a little, and
 * less the harder it is pulled.
 */
export function tugged(dx: number, dy: number, most = 14): Point {
  const pull = Math.hypot(dx, dy);
  if (pull === 0) return { x: 0, y: 0 };
  const give = (most * pull) / (pull + most * 3);
  return { x: (dx / pull) * give, y: (dy / pull) * give };
}

// ── Flying ────────────────────────────────────────────────────────────────

export type Step = {
  /** Where along the time it is, from 0 to 1. */
  offset: number;
  /** From the middle of the place it flies to. */
  x: number;
  y: number;
  scale: number;
  turn: number;
};

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * The path of a picture from one place to another: a curve that rises by
 * `lift` pixels on the way, with a slight turn into the direction it goes,
 * quick at first and gentle at the end. The last step is exactly in place.
 */
export function flightPath(
  from: Point,
  to: Point,
  fromScale: number,
  { lift = 24, toScale = 1, steps = 12 } = {},
): Step[] {
  const lean = Math.max(-7, Math.min(7, (to.x - from.x) / 24));
  return Array.from({ length: steps + 1 }, (_, step) => {
    const offset = step / steps;
    const t = easeOut(offset);
    const hump = 4 * t * (1 - t);
    return {
      offset,
      x: (from.x - to.x) * (1 - t),
      y: (from.y - to.y) * (1 - t) - lift * hump,
      scale: fromScale + (toScale - fromScale) * t,
      turn: lean * hump + 0,
    };
  });
}

/**
 * Whether something that stays on lies over most of a piece. Such a piece is
 * changed under it and does not slide across in front.
 */
export function mostlyUnder(piece: Box, over: Box[]): boolean {
  const area = (piece.right - piece.left) * (piece.bottom - piece.top);
  if (area <= 0) return false;
  return over.some((box) => {
    const wide =
      Math.min(piece.right, box.right) - Math.max(piece.left, box.left);
    const high =
      Math.min(piece.bottom, box.bottom) - Math.max(piece.top, box.top);
    return wide > 0 && high > 0 && (wide * high) / area > 0.6;
  });
}

// ── Sliding a tile ────────────────────────────────────────────────────────

/** How far a tile slides before letting go does it, and a flick. */
export const TILE_FAR = 28;
const TILE_FLICK = 14;

/** Whether letting go of a tile that slid this far finishes it. */
export function tileDone(dx: number, ms: number): boolean {
  const slid = Math.abs(dx);
  if (slid >= TILE_FAR) return true;
  return slid >= TILE_FLICK && slid / Math.max(ms, 1) > 0.4;
}
