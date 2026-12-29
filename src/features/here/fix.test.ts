import { describe, expect, it } from "vitest";
import { fixOf, isAt, isAway, isNews, minutesLeft, pinOf } from "./fix";

const LODGE = { lat: 44.0, lon: -72.7 };
/** So many metres north of the lodge. */
const at = (metres: number, over = {}) => ({
  lat: LODGE.lat + metres / 111_195,
  lon: LODGE.lon,
  accuracy: 20,
  moving: false,
  ...over,
});

describe("being at a place", () => {
  it("is within a short walk of its pin", () => {
    expect(isAt(at(150), LODGE)).toBe(true);
    expect(isAt(at(400), LODGE)).toBe(false);
  });
  it("is not said while driving past, or from a vague position", () => {
    expect(isAt(at(50, { moving: true }), LODGE)).toBe(false);
    expect(isAt(at(50, { accuracy: 3000 }), LODGE)).toBe(false);
  });
});

it("is away only when that is certain", () => {
  expect(isAway(at(900), LODGE)).toBe(false);
  expect(isAway(at(1500), LODGE)).toBe(true);
  expect(isAway(at(1500, { accuracy: 1000 }), LODGE)).toBe(false);
});

it("takes no pin that only stands for the town", () => {
  const plan = { ...LODGE, located_as: "Stowe, Vermont" };
  expect(pinOf(plan, "Stowe")).toBe(null);
  expect(pinOf({ ...plan, located_as: "Pine Lodge, Stowe" }, "Stowe")).toEqual(
    LODGE,
  );
  expect(pinOf(plan)).toEqual(LODGE);
});

it("reads what a phone says, with or without a speed", () => {
  const coords = { latitude: 44, longitude: -72, accuracy: 12 };
  expect(fixOf({ ...coords, speed: null }).moving).toBe(false);
  expect(fixOf({ ...coords, speed: 1.4 }).moving).toBe(false);
  expect(fixOf({ ...coords, speed: 14 }).moving).toBe(true);
});

it("leaves small steps out", () => {
  expect(isNews(null, at(0))).toBe(true);
  expect(isNews(at(0), at(15))).toBe(false);
  expect(isNews(at(0), at(60))).toBe(true);
  expect(isNews(at(0, { accuracy: 500 }), at(0))).toBe(true);
  expect(isNews(at(0), at(0, { moving: true }))).toBe(true);
});

describe("how long it still takes", () => {
  const drive = { mode: "drive", travelMinutes: 30 } as const;
  const dinner = at(10_000);

  it("goes by the journey that was looked up", () => {
    // Over the mountain: ten kilometres that take half an hour.
    expect(minutesLeft(at(0), dinner, drive, LODGE)).toBe(30);
    expect(minutesLeft(at(5000), dinner, drive, LODGE)).toBe(15);
  });
  it("goes by the distance from somewhere else", () => {
    expect(minutesLeft(at(-20_000), dinner, drive, LODGE)).toBe(46);
    expect(minutesLeft(at(0), dinner, drive, null)).toBe(21);
  });
  it("says nothing about a long way it knows nothing of", () => {
    expect(minutesLeft(at(-60_000), dinner, drive, null)).toBe(null);
  });
  it("says nothing about what keeps its own times", () => {
    const shuttle = { ...drive, mode: "shuttle" } as const;
    expect(minutesLeft(at(0), dinner, shuttle, LODGE)).toBe(null);
  });
});
