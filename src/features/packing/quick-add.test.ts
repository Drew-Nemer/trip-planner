import { describe, expect, it } from "vitest";
import { guessCategory } from "./categories";
import { parseQuickAdd } from "./quick-add";

describe("parseQuickAdd", () => {
  it.each([
    ["3 socks", "Socks", 3],
    ["2 pairs of socks", "Socks", 2],
    ["a pair of jeans", "Jeans", 1],
    ["socks x4", "Socks", 4],
  ])("reads %s", (typed, name, quantity) => {
    expect(parseQuickAdd(typed)).toEqual([{ name, quantity }]);
  });
});

describe("guessCategory", () => {
  it.each([
    ["Bag for wet things", "gear"],
    ["Zip bag for liquids", "gear"],
    ["Notebook", "gear"],
    ["Ice scraper", "gear"],
    ["Tissues", "toiletries"],
    ["Dress shoes", "shoes"],
  ])("files %s", (name, category) => {
    expect(guessCategory(name)).toBe(category);
  });
});
