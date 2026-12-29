import { describe, expect, it } from "vitest";
import { monthAfter, monthWeeks, pickDay, sayDays } from "./month";

describe("monthWeeks", () => {
  it("starts each week on Sunday and leaves the days outside empty", () => {
    const weeks = monthWeeks("2027-01");
    expect(weeks[0]).toEqual([
      null,
      null,
      null,
      null,
      null,
      "2027-01-01",
      "2027-01-02",
    ]);
    expect(weeks.at(-1)?.[0]).toBe("2027-01-31");
    expect(weeks.every((week) => week.length === 7)).toBe(true);
  });

  it("knows a leap year", () => {
    expect(monthWeeks("2028-02").flat()).toContain("2028-02-29");
    expect(monthWeeks("2027-02").flat()).not.toContain("2027-02-29");
  });
});

describe("monthAfter", () => {
  it("crosses the year both ways", () => {
    expect(monthAfter("2026-12", 1)).toBe("2027-01");
    expect(monthAfter("2027-01", -1)).toBe("2026-12");
  });
});

describe("pickDay", () => {
  it("takes the first day, then the last", () => {
    const first = pickDay({ from: null, to: null }, "2027-01-01");
    expect(first).toEqual({ from: "2027-01-01", to: null });
    expect(pickDay(first, "2027-01-03")).toEqual({
      from: "2027-01-01",
      to: "2027-01-03",
    });
  });

  it("takes an earlier day as a new first day", () => {
    expect(pickDay({ from: "2027-01-05", to: null }, "2027-01-02")).toEqual({
      from: "2027-01-02",
      to: null,
    });
  });

  it("starts over once both are set", () => {
    expect(
      pickDay({ from: "2027-01-01", to: "2027-01-03" }, "2027-02-10"),
    ).toEqual({ from: "2027-02-10", to: null });
  });

  it("allows a trip of one day", () => {
    expect(pickDay({ from: "2027-01-01", to: null }, "2027-01-01")).toEqual({
      from: "2027-01-01",
      to: "2027-01-01",
    });
  });
});

describe("sayDays", () => {
  it("says the days and how many there are", () => {
    expect(sayDays("2027-01-01", "2027-01-03")).toBe("Jan 1 to 3, 3 days");
    expect(sayDays("2026-12-30", "2027-01-02")).toBe("Dec 30 to Jan 2, 4 days");
    expect(sayDays("2027-01-01", "2027-01-01")).toBe("Jan 1, 1 day");
  });
});
