import { describe, expect, it } from "vitest";
import { townIn } from "./town";

describe("townIn", () => {
  it("finds the town and state in an address", () => {
    expect(townIn("700 Trapp Hill Road, Stowe, VT 05672")).toBe("Stowe, VT");
    expect(townIn("Topnotch Resort, 4000 Mountain Rd, Stowe, VT")).toBe(
      "Stowe, VT",
    );
    expect(townIn("Stowe, VT")).toBe("Stowe, VT");
    expect(townIn("1 Main St, New York, NY 10001, USA")).toBe("New York, NY");
  });

  it("does not guess at anything else", () => {
    expect(townIn("Main Street")).toBeNull();
    expect(townIn("10 Rue de Rivoli, Paris")).toBeNull();
    expect(townIn(null)).toBeNull();
  });
});
