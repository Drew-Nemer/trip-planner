import { describe, expect, it } from "vitest";
import { guessCategory } from "./categories";
import { lastThing } from "./last-thing";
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
    ["Powder blue scarf", "accessories"],
    ["Blush belt", "accessories"],
    ["Hair tie", "beauty"],
    ["Makeup bag", "beauty"],
  ])("files %s", (name, category) => {
    expect(guessCategory(name)).toBe(category);
  });
});

describe('"and" on a typed line', () => {
  it.each([
    ["socks and phone charger", ["Socks", "Phone charger"]],
    [
      "black dress, tights and ankle boots",
      ["Black dress", "Tights", "Ankle boots"],
    ],
    ["dress, tights, and boots", ["Dress", "Tights", "Boots"]],
    ["hat and gloves and a scarf", ["Hat", "Gloves", "Scarf"]],
    ["passport & wallet", ["Passport", "Wallet"]],
    ["black dress and black shoes", ["Black dress", "Black shoes"]],
    ["dress and black shoes", ["Dress", "Black shoes"]],
    ["phone and charger", ["Phone", "Charger"]],
    ["snowboard and helmet", ["Snowboard", "Helmet"]],
    ["black and white scarf and gloves", ["Black and white scarf", "Gloves"]],
    [
      "phone and laptop charger and socks",
      ["Phone and laptop charger", "Socks"],
    ],
    ["hat and a black and white scarf", ["Hat", "Black and white scarf"]],
  ])("reads %s as several", (typed, names) => {
    expect(parseQuickAdd(typed).map(({ name }) => name)).toEqual(names);
  });

  it.each([
    "Salt and pepper",
    "Black and white scarf",
    "Black & white dress",
    "Salt and pepper scarf",
    "Bra and panties set",
    "Phone and laptop charger",
    "Ski and snowboard boots",
    "Allergy and pain pills",
    "Long sleeve and short sleeve shirts",
    "Hand and body lotion",
    "Map and compass",
    "Bag for shoes and boots",
    "Hat and scarf for Dad",
    "Chocolate for Mom and Dad",
    "Socks and book of poems",
  ])("leaves %s as one", (typed) => {
    expect(parseQuickAdd(typed)).toEqual([{ name: typed, quantity: 1 }]);
  });

  it("counts each of them", () => {
    expect(parseQuickAdd("3 socks and two shirts")).toEqual([
      { name: "Socks", quantity: 3 },
      { name: "Shirts", quantity: 2 },
    ]);
  });

  it("drops an and with nothing after it", () => {
    expect(parseQuickAdd("socks and ")).toEqual([
      { name: "Socks", quantity: 1 },
    ]);
  });

  it.each([
    ["socks and ph", "socks, ", "ph"],
    ["hat, socks and 2 pan", "hat, socks, 2 ", "pan"],
    ["black and wh", "", "black and wh"],
    ["hat and black and wh", "hat, ", "black and wh"],
    ["socks and ", "socks, ", ""],
  ])("completes the last thing of %s", (line, before, typed) => {
    expect(lastThing(line)).toEqual({ before, typed });
  });
});
