/**
 * What a finger that comes down on a panel means: reading on in it, or
 * pulling it down to close it. Only sums, so that they can be tested.
 */

/** A finger has to go this far before anyone knows what it is doing. */
const DECIDES = 6;

/**
 * What a finger that has gone `dx` and `dy` is doing. On something that goes
 * sideways, such as a row of pictures, it has to go down more clearly.
 */
export function pullStart(
  dx: number,
  dy: number,
  isOnRail: boolean,
): "wait" | "pull" | "no" {
  if (Math.hypot(dx, dy) < DECIDES) return "wait";
  return dy > Math.abs(dx) * (isOnRail ? 2 : 1) ? "pull" : "no";
}

/** This share of a panel closes it, however slowly, within these bounds. */
const FAR = { share: 0.3, least: 64, most: 180 };
/** So does a flick: this far, at this many pixels a millisecond. */
const FLICK = { far: 40, speed: 0.5 };
/** A finger that comes back up this far has thought better of it. */
const BACK = 32;

/**
 * Whether letting go closes a panel that is `height` tall. `most` is the
 * furthest down the finger has been, and `speed` that of its last moment, in
 * pixels a millisecond, less than nothing on its way up.
 */
export function pullDone(
  { dy, most, speed }: { dy: number; most: number; speed: number },
  height: number,
): boolean {
  if (speed < -0.1 || most - dy > BACK) return false;
  const far = Math.max(FAR.least, Math.min(height * FAR.share, FAR.most));
  return dy >= far || (dy >= FLICK.far && speed >= FLICK.speed);
}
