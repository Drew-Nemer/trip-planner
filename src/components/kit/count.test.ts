import { describe, expect, it } from "vitest";
import { clampCount, parseCount, progressLabel, progressShare } from "./count";

describe("clampCount", () => {
  it("keeps a count between its smallest and largest value", () => {
    expect(clampCount(3)).toBe(3);
    expect(clampCount(0)).toBe(1);
    expect(clampCount(140)).toBe(99);
    expect(clampCount(5, 0, 4)).toBe(4);
  });

  it("falls back to the smallest value for something that is no number", () => {
    expect(clampCount(Number.NaN)).toBe(1);
  });
});

describe("parseCount", () => {
  it("reads a typed number", () => {
    expect(parseCount("12", 3)).toBe(12);
    expect(parseCount(" 7 ", 3)).toBe(7);
  });

  it("leaves the count alone when what was typed is not a number", () => {
    expect(parseCount("", 3)).toBe(3);
    expect(parseCount("two", 3)).toBe(3);
    expect(parseCount("-2", 3)).toBe(3);
    expect(parseCount("2.5", 3)).toBe(3);
  });

  it("holds a typed number to the limits", () => {
    expect(parseCount("0", 3)).toBe(1);
    expect(parseCount("500", 3)).toBe(99);
  });
});

describe("progressLabel", () => {
  it("says how many out of how many", () => {
    expect(progressLabel(4, 18, "packed")).toBe("4 of 18 packed");
    expect(progressLabel(0, 18, "packed")).toBe("0 of 18 packed");
  });

  it("says so when everything is done", () => {
    expect(progressLabel(18, 18, "packed")).toBe("All 18 packed");
    expect(progressLabel(1, 1, "packed")).toBe("1 packed");
  });

  it("says nothing when there is nothing to count", () => {
    expect(progressLabel(0, 0, "packed")).toBe("");
  });
});

describe("progressShare", () => {
  it("stays between none and all", () => {
    expect(progressShare(9, 18)).toBe(0.5);
    expect(progressShare(20, 18)).toBe(1);
    expect(progressShare(-1, 18)).toBe(0);
    expect(progressShare(0, 0)).toBe(0);
  });
});
