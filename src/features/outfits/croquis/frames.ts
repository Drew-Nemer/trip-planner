/**
 * Body shapes that differ in more than width: the shoulders, waist, hips and
 * arms each move by their own amount. Every piece of clothing is moved by the
 * same rule as the body, so whatever is worn still fits.
 */
type Pt = readonly [number, number];

export type Frame = {
  /** How far out the body's side is at a height, as [height, distance]. */
  side: Pt[];
  /** How far the arms move out, as [height, distance]. */
  arms: Pt[];
  /** How much thicker the arms are. */
  arm: number;
  /** How much wider everything is from the thighs down, as [height, times]. */
  legs: Pt[];
};

export const FRAMES = {
  /** Little difference between shoulders, waist and hips. */
  straight: {
    side: [
      [70, 7],
      [87, 27],
      [119, 32],
      [152, 28.5],
      [176, 26.5],
      [200, 28],
      [224, 30],
      [252, 30],
    ],
    arms: [
      [92, 1],
      [184, 3],
      [262, 0],
    ],
    arm: 1.04,
    legs: [
      [252, 0.95],
      [300, 0.98],
      [362, 1.03],
      [500, 1.04],
    ],
  },
  /** Wide shoulders over narrower hips. */
  broad: {
    side: [
      [70, 8],
      [87, 29],
      [119, 37],
      [152, 32.5],
      [176, 28.5],
      [200, 29.5],
      [224, 31.5],
      [252, 31.5],
    ],
    arms: [
      [92, 7],
      [184, 7.5],
      [262, 4],
    ],
    arm: 1.2,
    legs: [
      [252, 1],
      [300, 1.05],
      [362, 1.14],
      [500, 1.12],
    ],
  },
  /** Solid all the way down, fullest at the waist. */
  sturdy: {
    side: [
      [70, 8.5],
      [87, 30],
      [119, 40],
      [152, 41],
      [176, 42],
      [200, 42],
      [224, 41],
      [252, 39],
    ],
    arms: [
      [92, 8],
      [184, 12],
      [262, 9],
    ],
    arm: 1.28,
    legs: [
      [252, 1.2],
      [300, 1.2],
      [362, 1.22],
      [500, 1.15],
    ],
  },
} satisfies Record<string, Frame>;

/** The side of the body and the middle of the arm, as they are drawn. */
const DRAWN_SIDE: Pt[] = [
  [70, 6.4],
  [87, 26],
  [119, 31],
  [130, 31],
  [152, 25],
  [176, 20],
  [200, 27],
  [224, 33],
  [252, 32],
];
const DRAWN_ARM: Pt[] = [
  [92, 40],
  [97, 40],
  [140, 45],
  [184, 50],
  [224, 52],
  [262, 54],
  [297, 55],
];
/** From the middle of the arm to its inner edge, at its thickest. */
const ARM_INSIDE = 6;
/** Below the hands there are only legs and hems, which all move alike. */
const HANDS_END = 285;
const LEGS_ONLY = 320;

function at(table: readonly Pt[], y: number): number {
  if (y <= table[0][0]) return table[0][1];
  for (let i = 1; i < table.length; i++) {
    const [y1, v1] = table[i];
    const [y0, v0] = table[i - 1];
    if (y <= y1) return v0 + ((v1 - v0) * (y - y0)) / (y1 - y0);
  }
  return table[table.length - 1][1];
}

/** Where a point this far from the centre line ends up on a frame. */
export function frameOut(frame: Frame, from: number, y: number): number {
  const top = frame.side[0][0];
  // The head is the same on every frame.
  if (y <= 58) return from;
  const distance = Math.abs(from);
  const below = distance * at(frame.legs, y);
  if (y >= LEGS_ONLY) return Math.sign(from) * below;

  const drawn = at(DRAWN_SIDE, y);
  const wanted = at(frame.side, y);
  const middle = at(DRAWN_ARM, y);
  const inside = middle - ARM_INSIDE;
  const shift = at(frame.arms, y);
  const arm = (d: number) => middle + (d - middle) * frame.arm + shift;
  let out: number;
  if (y < 92) {
    // Neck and the slope of the shoulders.
    out = distance * (wanted / drawn);
  } else if (distance <= drawn || inside <= drawn) {
    out =
      distance <= drawn
        ? distance * (wanted / drawn)
        : Math.max(wanted, arm(distance));
  } else if (distance < inside) {
    // Between the body and the arm, where loose clothes hang.
    const part = (distance - drawn) / (inside - drawn);
    out = wanted + (arm(inside) - wanted) * part;
  } else {
    out = arm(distance);
  }
  // Ease in from the head, and out into the legs, so no line has a step.
  if (y < top) out = distance + (out - distance) * ((y - 58) / (top - 58));
  if (y > HANDS_END) {
    out += (below - out) * ((y - HANDS_END) / (LEGS_ONLY - HANDS_END));
  }
  return Math.sign(from) * out;
}
