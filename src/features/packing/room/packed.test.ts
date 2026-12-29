import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import { lookAlikes, mostPiles, TALL } from "./packed";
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

describe("lookAlikes", () => {
  const things = (...names: string[]) =>
    names.map(
      (name, at) =>
        ({ id: String(at), name, category: "health" }) as PackingItem,
    );

  it("names two medicines that come in the same bottle", () => {
    const found = lookAlikes(things("Medications", "Supplements"));
    expect([...found]).toEqual(["0", "1"]);
  });

  it("does not name one bottle, or the same thing twice", () => {
    expect(lookAlikes(things("Medications")).size).toBe(0);
    expect(lookAlikes(things("Medications", "medications")).size).toBe(0);
  });
});
