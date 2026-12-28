import { describe, expect, it } from "vitest";
import { stampIn } from "./clock";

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
