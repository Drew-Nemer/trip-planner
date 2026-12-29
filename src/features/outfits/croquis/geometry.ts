/**
 * The figure's measurements and the few shapes everything on it is drawn with.
 * Points are on the figure's own page, 240 wide and 560 high, with the body's
 * centre line at 120.
 */

import type { Paint, Shape } from "./croquis";

export type Pt = readonly [number, number];
/** A point on a limb's centre line with the limb's half-width there. */
export type Rib = readonly [number, number, number];

export const CX = 120;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const round = (value: number) => Math.round(value * 10) / 10;

/** Reads a [y, value] table, in a straight line between its rows. */
export function at(table: readonly Pt[], y: number): number {
  const first = table[0];
  const last = table[table.length - 1];
  if (y <= first[0]) return first[1];
  for (let i = 1; i < table.length; i++) {
    const [y1, v1] = table[i];
    const [y0, v0] = table[i - 1];
    if (y <= y1) return lerp(v0, v1, (y - y0) / (y1 - y0));
  }
  return last[1];
}

/** A smooth path through the points. A point listed twice makes a corner. */
export function path(points: readonly Pt[], closed = true): string {
  const n = points.length;
  const get = (i: number) =>
    closed ? points[(i + n) % n] : points[Math.max(0, Math.min(n - 1, i))];
  let d = `M${round(points[0][0])} ${round(points[0][1])}`;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [p0, p1, p2, p3] = [get(i - 1), get(i), get(i + 1), get(i + 2)];
    if (p1[0] === p2[0] && p1[1] === p2[1]) continue;
    d += `C${round(p1[0] + (p2[0] - p0[0]) / 6)} ${round(p1[1] + (p2[1] - p0[1]) / 6)} ${round(p2[0] - (p3[0] - p1[0]) / 6)} ${round(p2[1] - (p3[1] - p1[1]) / 6)} ${round(p2[0])} ${round(p2[1])}`;
  }
  return closed ? `${d}Z` : d;
}

/** Mirrors points given as [distance from the centre line, y] into an outline. */
export function sym(right: readonly Pt[]): Pt[] {
  return [
    ...right.map(([dx, y]) => [CX + dx, y] as const),
    ...[...right]
      .reverse()
      .filter(([dx]) => dx !== 0)
      .map(([dx, y]) => [CX - dx, y] as const),
  ];
}

export const flip = (points: readonly Pt[]): Pt[] =>
  points.map(([x, y]) => [2 * CX - x, y] as const);
export const corner = (x: number, y: number): Pt[] => [
  [x, y],
  [x, y],
];

/** The outline of a limb, with square ends. */
export function tube(ribs: readonly Rib[]): Pt[] {
  const left: Pt[] = [];
  const right: Pt[] = [];
  ribs.forEach(([x, y, half], i) => {
    const before = ribs[Math.max(0, i - 1)];
    const after = ribs[Math.min(ribs.length - 1, i + 1)];
    const dx = after[0] - before[0];
    const dy = after[1] - before[1];
    const length = Math.hypot(dx, dy) || 1;
    left.push([x + (dy / length) * half, y - (dx / length) * half]);
    right.push([x - (dy / length) * half, y + (dx / length) * half]);
  });
  right.reverse();
  return [
    left[0],
    ...left,
    left[left.length - 1],
    right[0],
    ...right,
    right[right.length - 1],
  ];
}

export const circle = (cx: number, cy: number, r: number) =>
  `M${round(cx - r)} ${cy}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

// The figure: about ten heads tall, long in the leg, as fashion sketches are.
export const BODY_HALF: Pt[] = [
  [119, 31],
  [130, 31],
  [152, 25],
  [176, 20],
  [200, 27],
  [224, 33],
  [252, 32],
];
export const LEG_X: Pt[] = [
  [250, 17],
  [362, 14],
  [478, 11],
];
export const LEG_HALF: Pt[] = [
  [250, 16],
  [300, 14.5],
  [340, 11],
  [362, 9],
  [395, 10.5],
  [440, 7.5],
  [478, 5],
];
export const ARM: Rib[] = [
  [160, 97, 8],
  [165, 140, 7.2],
  [170, 184, 6],
  [172, 224, 5.4],
  [174, 262, 4],
];

/** A point along the right arm: 0 at the shoulder, 1 the elbow, 2 the wrist. */
export function arm(t: number): Rib {
  const scaled = Math.max(0, Math.min(2, t)) * 2;
  const i = Math.min(ARM.length - 2, Math.floor(scaled));
  const a = ARM[i];
  const b = ARM[i + 1];
  const part = scaled - i;
  return [
    lerp(a[0], b[0], part),
    lerp(a[1], b[1], part),
    lerp(a[2], b[2], part),
  ];
}

export const legRib = (y: number, extra = 0): Rib => [
  CX + at(LEG_X, y),
  y,
  at(LEG_HALF, y) + extra,
];
export const LEG_YS = [250, 300, 340, 362, 395, 440, 478];
export const both = (points: readonly Pt[]) => [points, flip(points)];

export function paint(
  points: readonly Pt[],
  look: Paint,
  more: Partial<Shape> = {},
): Shape {
  return {
    d: path(points),
    fill: look.color,
    print: look.print,
    material: look.material,
    sketch: !look.colorKnown,
    ...more,
  };
}
export const seam = (
  points: readonly Pt[],
  more: Partial<Shape> = {},
): Shape => ({
  d: path(points, false),
  line: "detail",
  ...more,
});
