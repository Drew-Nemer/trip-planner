import { describe, expect, it } from "vitest";
import { addMinutes, minutesTo, stampAt, stampIn } from "./clock";

const at = new Date("2027-01-02T04:05:00Z");

describe("stampIn", () => {
  it("reads the traveller's own day, not the server's", () => {
    expect(stampIn("America/New_York", at)).toBe("2027-01-01T23:05");
    expect(stampIn("Europe/Lisbon", at)).toBe("2027-01-02T04:05");
  });

  it("writes midnight as 00, not 24", () => {
    expect(stampIn("UTC", new Date("2027-01-02T00:00:00Z"))).toBe(
      "2027-01-02T00:00",
    );
  });

  it("says nothing without a zone it knows", () => {
    expect(stampIn(null, at)).toBeNull();
    expect(stampIn("Nowhere/Special", at)).toBeNull();
  });
});

describe("sums with stamps", () => {
  it("reads a day and a time as they are saved", () => {
    expect(stampAt("2027-01-02", "19:30:00")).toBe("2027-01-02T19:30");
  });

  it("carries over midnight and the end of the year", () => {
    expect(addMinutes("2026-12-31T23:30", 45)).toBe("2027-01-01T00:15");
    expect(minutesTo("2026-12-31T23:30", "2027-01-01T00:15")).toBe(45);
    expect(minutesTo("2027-01-01T00:15", "2026-12-31T23:30")).toBe(-45);
  });

  it("counts by the clock on the wall on the night it changes", () => {
    expect(addMinutes("2027-03-14T01:30", 60)).toBe("2027-03-14T02:30");
  });
});
