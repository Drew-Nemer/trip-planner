/** How long after a change was seen a tap in the same place is no new one. */
const SOON = 400;
/** How far apart two taps of one finger can be, in pixels. */
const NEAR = 40;

type Spot = { x: number; y: number };

/**
 * Packing a thing moves the next one under the finger. The second half of a
 * double tap, or a second try because nothing seemed to happen, would pack
 * that one too, and it would stay home while the list says it is in. So a tap
 * in the same place doesn't count until the change has been on the screen for a
 * moment. A tap anywhere else always does.
 */
export function secondTaps(now = () => performance.now(), soon = SOON) {
  let last: (Spot & { at: number }) | null = null;
  return {
    /** A tap there just changed something. */
    changed(spot: Spot) {
      const it = { ...spot, at: now() };
      last = it;
      return {
        /** The change is on the screen: the moment starts here. */
        seen() {
          it.at = now();
        },
      };
    },
    /** Whether a tap there is the same one again. */
    isAgain: ({ x, y }: Spot): boolean =>
      last !== null &&
      now() - last.at < soon &&
      Math.hypot(x - last.x, y - last.y) < NEAR,
  };
}
