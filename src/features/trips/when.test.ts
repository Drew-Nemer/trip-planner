import { describe, expect, it } from "vitest";
import { tripDates, tripWhen } from "./when";

const vermont = { start_date: "2027-01-01", end_date: "2027-01-03" };

describe("tripDates", () => {
  it("names a month once, and both when a trip runs into the next", () => {
    expect(tripDates(vermont)).toBe("January 1 to 3");
    expect(
      tripDates({ start_date: "2026-12-30", end_date: "2027-01-02" }),
    ).toBe("December 30 to January 2");
    expect(
      tripDates({ start_date: "2027-06-12", end_date: "2027-06-12" }),
    ).toBe("June 12");
  });
});

describe("tripWhen", () => {
  it("says the weekday in the week before", () => {
    expect(tripWhen(vermont, "2026-12-24")).toBe("January 1 to 3");
    expect(tripWhen(vermont, "2026-12-25")).toBe("Friday, in 7 days");
    expect(tripWhen(vermont, "2026-12-29")).toBe("Friday, in 3 days");
    expect(tripWhen(vermont, "2026-12-31")).toBe("Tomorrow");
  });

  it("counts the days while it is on", () => {
    expect(tripWhen(vermont, "2027-01-01")).toBe("Day 1 of 3");
    expect(tripWhen(vermont, "2027-01-03")).toBe("Day 3 of 3");
    const day = { start_date: "2027-01-01", end_date: "2027-01-01" };
    expect(tripWhen(day, "2027-01-01")).toBe("Today");
  });

  it("adds the year only when the date alone could be this year's", () => {
    expect(tripWhen(vermont, "2026-08-01")).toBe("January 1 to 3");
    expect(tripWhen(vermont, "2026-01-05")).toBe("January 1 to 3, 2027");
    expect(tripWhen(vermont, null)).toBe("January 1 to 3");
  });
});
