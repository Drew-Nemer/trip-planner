import { describe, expect, it } from "vitest";
import { momentOf } from "./zone";

const iso = (day: string, clock: string, zone: string) =>
  momentOf(day, clock, zone)?.toISOString();

describe("momentOf", () => {
  it("reads a clock where the plan is", () => {
    expect(iso("2027-01-02", "18:15", "America/New_York")).toBe(
      "2027-01-02T23:15:00.000Z",
    );
    expect(iso("2027-01-02", "18:15:00", "Europe/Berlin")).toBe(
      "2027-01-02T17:15:00.000Z",
    );
  });

  it("crosses the date line", () => {
    expect(iso("2027-01-02", "08:00", "Pacific/Auckland")).toBe(
      "2027-01-01T19:00:00.000Z",
    );
  });

  it("is right on the days the clocks change", () => {
    expect(iso("2027-03-14", "01:30", "America/New_York")).toBe(
      "2027-03-14T06:30:00.000Z",
    );
    expect(iso("2027-03-14", "03:30", "America/New_York")).toBe(
      "2027-03-14T07:30:00.000Z",
    );
    expect(iso("2027-11-07", "08:00", "America/New_York")).toBe(
      "2027-11-07T13:00:00.000Z",
    );
  });

  it("does not guess for a zone nobody knows", () => {
    expect(momentOf("2027-01-02", "18:15", "Stowe")).toBeNull();
  });
});
