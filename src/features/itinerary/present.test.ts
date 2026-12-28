import { describe, expect, it } from "vitest";
import { type DayMark, readPresent } from "./present";

const plan = (at: string | null, until?: string, say = "it"): DayMark => ({
  at,
  until,
  plan: true,
  say,
});
const line = (at: string | null, say?: string): DayMark => ({
  at,
  plan: false,
  say,
});
const at = (clock: string) =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

describe("readPresent", () => {
  const day = [
    plan("07:00"),
    plan("08:00", "09:00"),
    line("09:30", "leave for the ranch"),
    plan("10:00", "11:30"),
    line("11:45", "leave for lunch"),
    plan("12:30"),
    plan(null),
  ];

  it("puts now under the plan under way, and says how long is left", () => {
    const present = readPresent(day, at("11:10"));
    expect(present.nowAt).toBe(4);
    expect(present.leftHere).toBe(20);
  });

  it("names the next thing, a time to leave included", () => {
    expect(readPresent(day, at("11:10")).next).toEqual({
      index: 4,
      minutes: 35,
    });
    expect(readPresent(day, at("12:00")).next).toEqual({
      index: 5,
      minutes: 30,
    });
  });

  it("folds what is over but keeps the plan under way", () => {
    expect(readPresent(day, at("11:10")).earlier).toBe(3);
  });

  it("does not fold a single earlier plan", () => {
    expect(readPresent(day, at("08:30")).earlier).toBe(0);
  });

  it("sits above everything before the day starts", () => {
    expect(readPresent(day, at("06:00"))).toEqual({
      nowAt: 0,
      earlier: 0,
      leftHere: null,
      next: { index: 0, minutes: 60 },
    });
  });

  it("sits under the last timed plan at night, above those with no time", () => {
    const present = readPresent(day, at("23:00"));
    expect(present.nowAt).toBe(6);
    expect(present.next).toBeNull();
  });

  it("stays in one place when a leave-by comes before the plan above it", () => {
    const tight = [plan("09:00"), line("08:50", "leave"), plan("09:30")];
    expect(readPresent(tight, at("08:55")).nowAt).toBe(0);
    expect(readPresent(tight, at("09:10")).nowAt).toBe(2);
  });

  it("does not guess an end past midnight", () => {
    expect(
      readPresent([plan("22:00", "06:00")], at("23:00")).leftHere,
    ).toBeNull();
  });

  it("copes with a day of plans with no times", () => {
    expect(readPresent([plan(null), plan(null)], at("12:00"))).toEqual({
      nowAt: 0,
      earlier: 0,
      leftHere: null,
      next: null,
    });
    expect(readPresent([], at("12:00")).nowAt).toBe(0);
  });
});
