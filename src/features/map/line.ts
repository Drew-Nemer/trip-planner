/** The shape of a road, and going along it. */
import type { Point } from "@/features/travel/distance";
import { onWorld, type Spot } from "./project";

const PRECISION = 1e5;

/**
 * Reads a line as the routing service writes it: Google's encoded polyline
 * format, with five decimals. Anything else gives an empty line.
 * https://developers.google.com/maps/documentation/utilities/polylinealgorithm
 */
export function readLine(text: string): Point[] {
  const points: Point[] = [];
  let at = 0;
  let lat = 0;
  let lon = 0;
  const next = (): number | null => {
    let value = 0;
    let shift = 0;
    for (;;) {
      const code = text.charCodeAt(at++) - 63;
      if (!(code >= 0 && code < 64) || shift > 30) return null;
      value |= (code & 31) << shift;
      shift += 5;
      if (code < 32) return value & 1 ? ~(value >> 1) : value >> 1;
    }
  };
  while (at < text.length) {
    const [down, across] = [next(), next()];
    if (down === null || across === null) return [];
    lat += down;
    lon += across;
    points.push({ lat: lat / PRECISION, lon: lon / PRECISION });
  }
  return points;
}

/** How far sideways a line bends where no road is known, as a share of it. */
const BEND = { sketch: 0.1, air: 0.22 } as const;
const STEPS = 24;

/**
 * A gentle curve between two places, for a way whose road is not known, and a
 * higher one for a flight. It always bends the same way, up from the ground.
 */
export function curve(from: Point, to: Point, how: keyof typeof BEND): Spot[] {
  const [a, b] = [onWorld(from), onWorld(to)];
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const side = dx >= 0 ? 1 : -1;
  const top = {
    x: (a.x + b.x) / 2 + dy * BEND[how] * 2 * side,
    y: (a.y + b.y) / 2 - dx * BEND[how] * 2 * side,
  };
  return Array.from({ length: STEPS + 1 }, (_, step) => {
    const t = step / STEPS;
    const [p, q, r] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
    return {
      x: p * a.x + q * top.x + r * b.x,
      y: p * a.y + q * top.y + r * b.y,
    };
  });
}

/** A line with how far along each of its spots is, to walk it evenly. */
export type Measured = { spots: Spot[]; along: number[]; length: number };

export function measure(spots: Spot[]): Measured {
  let length = 0;
  const along = spots.map((spot, index) => {
    if (index > 0) {
      const before = spots[index - 1];
      length += Math.hypot(spot.x - before.x, spot.y - before.y);
    }
    return length;
  });
  return { spots, along, length };
}

/** Where someone is after a part of a line, from 0 to 1. */
export function alongLine(
  { spots, along, length }: Measured,
  part: number,
): Spot & { index: number } {
  const last = spots.length - 1;
  if (last <= 0 || length === 0) return { ...spots[0], index: 0 };
  const goal = Math.min(1, Math.max(0, part)) * length;
  const next = Math.max(
    1,
    along.findIndex((far) => far >= goal),
  );
  const [from, to] = [spots[next - 1], spots[next]];
  const step = along[next] - along[next - 1];
  const t = step === 0 ? 0 : (goal - along[next - 1]) / step;
  return {
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
    index: next - 1,
  };
}
