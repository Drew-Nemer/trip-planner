import { describe, expect, it } from "vitest";
import { mostPiles, TALL } from "./packed";
import { layPiles } from "./piles";

describe("mostPiles", () => {
  it.each([0, 1, 3, 4, 6])("can all be tapped above %i small bags", (bags) => {
    const { piles } = layPiles(mostPiles(bags), bags, TALL);
    for (const { w, h } of piles) expect(Math.min(w, h)).toBeGreaterThan(44);
  });

  it("keeps the kinds apart above one row of small bags", () => {
    expect(mostPiles(TALL.organizers)).toBe(mostPiles(0));
  });
});
