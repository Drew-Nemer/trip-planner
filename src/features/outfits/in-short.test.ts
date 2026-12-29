import { describe, expect, it } from "vitest";
import { inShort } from "./in-short";

describe("a name in short", () => {
  it("stays as it is where it fits", () => {
    expect(inShort("Dinner", 13)).toBe("Dinner");
    expect(inShort("Old town walk", 13)).toBe("Old town walk");
  });

  it("keeps whole words, and none that leads nowhere", () => {
    expect(inShort("Wander the market", 13)).toBe("Wander");
    expect(inShort("Sunset at the lighthouse", 13)).toBe("Sunset");
    expect(inShort("Photos from the hill park", 13)).toBe("Photos");
    expect(inShort("Flight to Seattle", 13)).toBe("Flight");
  });

  it("stops where the name itself does", () => {
    expect(inShort("Jazz, then a very late dinner", 13)).toBe("Jazz");
    expect(inShort("Twelve seats, then jazz", 13)).toBe("Twelve seats");
  });

  it("cuts one long word with dots", () => {
    expect(inShort("Schwarzwaldwanderung", 13)).toBe("Schwarzwaldw…");
  });
});
