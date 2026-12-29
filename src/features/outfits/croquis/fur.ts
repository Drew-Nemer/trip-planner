/**
 * Fur has no clean edge. This takes any outline and lets short tufts stick out
 * of it, falling a little downwards, so every garment can be made of fur
 * without a drawing of its own.
 */

type Point = readonly [x: number, y: number];

const round = (value: number) => Math.round(value * 10) / 10;

/** How far apart the tufts stand, and how far they stick out. */
const APART = 6.5;
const OUT = 3.4;
const UNEVEN = [1, 0.62, 1.2, 0.8, 1.05, 0.7];

/** The corners of an outline whose curves are cut into short straight lines. */
function cornersOf(outline: string): Point[] {
  const points: Point[] = [];
  let from: Point = [0, 0];
  for (const [, command, rest] of outline.matchAll(/([MLC])([^MLCZ]*)/g)) {
    const given = [...rest.matchAll(/([-\d.]+) ([-\d.]+)/g)].map(
      ([, x, y]): Point => [Number(x), Number(y)],
    );
    if (command !== "C") {
      points.push(...given);
    } else {
      for (let i = 0; i + 2 < given.length; i += 3) {
        const [a, b, to] = given.slice(i, i + 3);
        const start = i ? given[i - 1] : from;
        for (const t of [0.25, 0.5, 0.75, 1]) {
          const u = 1 - t;
          const on = (axis: 0 | 1) =>
            u ** 3 * start[axis] +
            3 * u * u * t * a[axis] +
            3 * u * t * t * b[axis] +
            t ** 3 * to[axis];
          points.push([on(0), on(1)]);
        }
      }
    }
    from = given.at(-1) ?? from;
  }
  return points;
}

/** The same line walked in even steps, back to where it began. */
function evenly(points: readonly Point[], step: number): Point[] {
  const walked: Point[] = [];
  let left = 0;
  points.forEach(([x, y], at) => {
    const [toX, toY] = points[(at + 1) % points.length];
    const length = Math.hypot(toX - x, toY - y);
    let along = left;
    for (; along < length; along += step)
      walked.push([
        x + ((toX - x) * along) / length,
        y + ((toY - y) * along) / length,
      ]);
    left = along - length;
  });
  return walked;
}

function tufted(outline: string, scale: number): string {
  const line = evenly(cornersOf(outline), APART * scale);
  if (line.length < 4) return outline;
  const next = (at: number) => line[(at + 1) % line.length];
  // Which way round it is drawn says which side is the outside.
  const area = line.reduce(
    (sum, [x, y], at) => sum + x * next(at)[1] - next(at)[0] * y,
    0,
  );
  const outward = area > 0 ? 1 : -1;
  const parts = line.map(([x, y], at) => {
    const [toX, toY] = next(at);
    const length = Math.hypot(toX - x, toY - y) || 1;
    const out = OUT * scale * UNEVEN[at % UNEVEN.length];
    const tipX = (x + toX) / 2 + (outward * (toY - y) * out) / length;
    const tipY =
      (y + toY) / 2 - (outward * (toX - x) * out) / length + out * 0.6;
    return `L${round(tipX)} ${round(tipY)}L${round(toX)} ${round(toY)}`;
  });
  return `M${round(line[0][0])} ${round(line[0][1])}${parts.join("")}Z`;
}

/**
 * An outline with a furry edge. A drawing on its own, in a box of 100, is
 * bigger than the same thing on the figure: `scale` makes its tufts match.
 */
export const shaggy = (d: string, scale = 1): string =>
  // Circles are small, and a build has to know them as circles.
  /a/.test(d)
    ? d
    : d
        .split("Z")
        .filter((outline) => outline.trim())
        .map((outline) => tufted(outline, scale))
        .join("");
