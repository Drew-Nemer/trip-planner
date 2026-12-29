import { describe, expect, it } from "vitest";
import { alongLine, curve, measure, readLine } from "./line";
import { onWorld } from "./project";
import { GARDEN, HOTEL } from "./sample";

describe("readLine", () => {
  it("reads the example of the format's own page", () => {
    expect(readLine("_p~iF~ps|U_ulLnnqC_mqNvxq`@")).toEqual([
      { lat: 38.5, lon: -120.2 },
      { lat: 40.7, lon: -120.95 },
      { lat: 43.252, lon: -126.453 },
    ]);
  });

  it("gives an empty line for anything else", () => {
    expect(readLine("")).toEqual([]);
    expect(readLine("_p~iF~ps|U_ulL")).toEqual([]);
    expect(readLine("not a line é")).toEqual([]);
  });
});

describe("a line", () => {
  const straight = measure([
    { x: 0, y: 0 },
    { x: 1, y: 0 },
    { x: 1, y: 3 },
  ]);

  it("is walked evenly", () => {
    expect(straight.length).toBe(4);
    expect(alongLine(straight, 0)).toEqual({ x: 0, y: 0, index: 0 });
    expect(alongLine(straight, 0.5)).toEqual({ x: 1, y: 1, index: 1 });
    expect(alongLine(straight, 2)).toEqual({ x: 1, y: 3, index: 1 });
  });

  it("without any length stays where it is", () => {
    const spot = { x: 0.5, y: 0.5 };
    expect(alongLine(measure([spot]), 0.7)).toEqual({ ...spot, index: 0 });
    expect(alongLine(measure([spot, spot]), 0.7)).toEqual({
      ...spot,
      index: 0,
    });
  });
});

describe("curve", () => {
  it("begins and ends at the places, and bends up in between", () => {
    const [from, to] = [onWorld(HOTEL), onWorld(GARDEN)];
    const spots = curve(HOTEL, GARDEN, "sketch");
    expect(spots[0].x).toBeCloseTo(from.x, 12);
    expect(spots.at(-1)?.y).toBeCloseTo(to.y, 12);
    const middle = spots[Math.floor(spots.length / 2)];
    expect(middle.y).toBeLessThan((from.y + to.y) / 2);
  });

  it("goes higher through the air", () => {
    const halfway = (how: "sketch" | "air") => curve(HOTEL, GARDEN, how)[12].y;
    expect(halfway("air")).toBeLessThan(halfway("sketch"));
  });
});
