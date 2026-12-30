import { describe, expect, it } from "vitest";
import { type Hill, namedNext, see, under } from "./hill";

const hill: Hill = { middle: 195, foot: 640, from: 300, ease: 420 };

describe("see", () => {
  it("shows the front row at its own size", () => {
    expect(see(hill, { x: 40, y: 300 })).toEqual({ x: 235, y: 640, scale: 1 });
  });

  it("makes things smaller further away, but never tiny", () => {
    const scales = [300, 600, 1200, 9000].map(
      (y) => see(hill, { x: 0, y }).scale,
    );
    expect([...scales].sort((a, b) => b - a)).toEqual(scales);
    expect(Math.min(...scales)).toBeGreaterThanOrEqual(0.82);
  });

  it("never lets a row overtake the one behind it", () => {
    const heights = Array.from(
      { length: 60 },
      (_, index) => see(hill, { x: 0, y: index * 50 }).y,
    );
    expect([...heights].sort((a, b) => b - a)).toEqual(heights);
  });
});

describe("under", () => {
  it("finds the spot on the ground under a finger", () => {
    for (const spot of [
      { x: -120, y: 310 },
      { x: 80, y: 700 },
      { x: 10, y: 60 },
    ]) {
      const found = under(hill, see(hill, spot));
      expect(found.x).toBeCloseTo(spot.x, 3);
      expect(found.y).toBeCloseTo(spot.y, 3);
    }
  });
});

describe("namedNext", () => {
  const until = { read: 600, seen: 660 };

  it("names the first day one cannot read yet", () => {
    expect(namedNext([350, 500, 640, 800], until)).toBe(2);
    expect(namedNext([350, 500, 700, 850], until)).toBe(2);
  });

  it("names none while the last day is in sight", () => {
    expect(namedNext([350, 500, 640], until)).toBe(-1);
    expect(namedNext([350, 500], until)).toBe(-1);
    expect(namedNext([], until)).toBe(-1);
  });
});
