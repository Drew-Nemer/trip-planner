import { describe, expect, it } from "vitest";
import {
  clock,
  clockWithHalf,
  firstHour,
  halfHourAt,
  hourLabel,
  isDark,
  isEvening,
  snapped,
} from "./hours";

describe("the hours", () => {
  it("begin at eight, or earlier when something is on", () => {
    expect(firstHour([])).toBe(8);
    expect(firstHour([600, 720])).toBe(8);
    expect(firstHour([600, 385])).toBe(6);
  });

  it("are named every third one", () => {
    expect([8, 9, 12, 15, 24].map(hourLabel)).toEqual([
      null,
      "9 AM",
      "noon",
      "3 PM",
      null,
    ]);
  });

  it("are written the short way", () => {
    expect(clock(870)).toBe("2:30");
    expect(clockWithHalf(870)).toBe("2:30 PM");
    expect(clockWithHalf(720)).toBe("12 PM");
    expect(clockWithHalf(0)).toBe("12 AM");
  });

  it("are dark late and before dawn", () => {
    expect([4, 12, 21, 22].map((hour) => isDark(hour * 60))).toEqual([
      true,
      false,
      false,
      true,
    ]);
    expect([4 * 60, 17 * 60, 18 * 60].map(isEvening)).toEqual([
      true,
      false,
      true,
    ]);
  });
});

describe("where a plan is let go", () => {
  it("is the nearest quarter of an hour", () => {
    expect(snapped(607)).toBe(600);
    expect(snapped(608)).toBe(615);
  });

  it("leaves room for the whole plan before midnight", () => {
    expect(snapped(23 * 60, 120)).toBe(22 * 60);
    expect(snapped(-30)).toBe(0);
  });
});

it("a tap on free time starts at the half hour under it", () => {
  expect(halfHourAt(629)).toBe(600);
  expect(halfHourAt(630)).toBe(630);
  expect(halfHourAt(5000)).toBe(23 * 60 + 30);
});
