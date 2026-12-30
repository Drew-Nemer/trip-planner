import { describe, expect, it } from "vitest";
import type { Stop } from "@/features/board/stops";
import { dayStoodOn } from "./path-days";

const stops = ["2027-02-05", "2027-02-05", "2027-02-06", "2027-02-08"].map(
  (day, index) => ({ id: `${index}`, day }) as Stop,
);

describe("the day one is looking at on the path", () => {
  it("is the first day where the path opens on nothing in particular", () => {
    expect(dayStoodOn(stops, 0, { at: 0 })).toBe("2027-02-05");
  });

  it("is that of the plan they walked to, or are nearest to", () => {
    const opened = { at: 0, on: "2027-02-05" };
    expect(dayStoodOn(stops, 2, opened)).toBe("2027-02-06");
    expect(dayStoodOn(stops, 2.7, opened)).toBe("2027-02-08");
  });

  it("is the day asked for, also when nothing is planned on it", () => {
    const opened = { at: 3, on: "2027-02-07" };
    expect(dayStoodOn(stops, 3, opened)).toBe("2027-02-07");
    expect(dayStoodOn(stops, 2, opened)).toBe("2027-02-06");
  });

  it("is none on a trip without plans", () => {
    expect(dayStoodOn([], 0, { at: 0 })).toBeUndefined();
  });
});
