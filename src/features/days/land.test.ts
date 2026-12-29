import { describe, expect, it } from "vitest";
import {
  DAY,
  type DayCount,
  pathThrough,
  type Shore,
  shapeOf,
  standsOn,
} from "./land";

const counts: DayCount[] = [0, 1, 2, 3, 6].flatMap((before) =>
  [0, 1, 2, 3, 6].flatMap((after) => [
    { before, heading: true, after, over: false },
    ...(before === 0 ? [{ before, heading: false, after, over: false }] : []),
    ...(after === 0 ? [{ before, heading: true, after, over: true }] : []),
  ]),
);
const shores: Shore[] = ["land", "water"];

describe("shapeOf", () => {
  it("shows every plan, on a card or in the count of the rest", () => {
    for (const shore of shores) {
      for (const count of counts) {
        const shape = shapeOf(count, shore);
        expect(shape.before.length + shape.earlier).toBe(count.before);
        expect(shape.after.length + shape.later).toBe(count.after);
        expect(shape.own !== null).toBe(count.heading);
      }
    }
  });

  it("never stands two cards in one place", () => {
    for (const shore of shores) {
      for (const count of counts) {
        const { before, after, own } = shapeOf(count, shore);
        const spots = [...before, ...after, ...(own ? [own.spot] : [])];
        const taken = spots.map(({ x, foot }) => `${x} ${foot}`);
        expect(new Set(taken).size).toBe(taken.length);
      }
    }
  });
});

describe("pathThrough", () => {
  it("runs through every day without a gap, and she stands on it", () => {
    const shapes = counts.slice(0, 8).map((count) => shapeOf(count));
    const path = pathThrough(shapes);
    for (let n = 1; n < path.length; n++) {
      const step = Math.hypot(
        path[n].x - path[n - 1].x,
        path[n].y - path[n - 1].y,
      );
      expect(step).toBeLessThan(12);
    }
    const stands = standsOn(path, shapes);
    expect(stands).toHaveLength(shapes.length);
    stands.forEach(({ x }, day) => {
      expect(Math.abs(x - (day * DAY + shapes[day].she))).toBeLessThan(6);
    });
  });
});
