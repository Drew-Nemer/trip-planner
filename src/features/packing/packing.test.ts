import { describe, expect, it } from "vitest";
import { guessCategory } from "./categories";
import { parseQuickAdd } from "./quick-add";

describe("parseQuickAdd", () => {
  it("splits one line into several items with quantities", () => {
    expect(parseQuickAdd("3 socks, charger; toothbrush x2")).toEqual([
      { name: "Socks", quantity: 3 },
      { name: "Charger", quantity: 1 },
      { name: "Toothbrush", quantity: 2 },
    ]);
  });

  it("ignores empty pieces", () => {
    expect(parseQuickAdd(" , ,")).toEqual([]);
  });
});

describe("guessCategory", () => {
  it.each([
    ["Passport", "documents"],
    ["Wool socks", "clothing"],
    ["Bras", "clothing"],
    ["Snow boots", "shoes"],
    ["Gold hoops", "accessories"],
    ["Sunglasses", "accessories"],
    ["Hairbrush", "beauty"],
    ["Curling iron", "beauty"],
    ["Mascara", "beauty"],
    ["Toothbrush", "toiletries"],
    ["Towel", "toiletries"],
    ["Vitamins", "health"],
    ["Medications", "health"],
    ["Phone charger", "electronics"],
    ["iPad", "electronics"],
    ["Ski goggles", "gear"],
    ["Something odd", "other"],
  ])("files %s under %s", (name, category) => {
    expect(guessCategory(name)).toBe(category);
  });
});
