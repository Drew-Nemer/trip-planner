import { describe, expect, it } from "vitest";
import { packingIsUrgent } from "./packing-urgent";

const trip = { start_date: "2027-01-08", end_date: "2027-01-11" };

describe("packingIsUrgent", () => {
  it.each([
    ["2026-10-01", false],
    ["2026-12-31", false],
    ["2027-01-01", true],
    ["2027-01-07", true],
    ["2027-01-08", true],
    ["2027-01-11", true],
    ["2027-01-12", false],
  ])("on %s it is %s", (today, urgent) => {
    expect(packingIsUrgent(trip, today)).toBe(urgent);
  });

  it("counts the days over the end of a year", () => {
    const newYear = { start_date: "2027-01-01", end_date: "2027-01-03" };
    expect(packingIsUrgent(newYear, "2026-12-24")).toBe(false);
    expect(packingIsUrgent(newYear, "2026-12-25")).toBe(true);
  });
});
