import { describe, expect, it } from "vitest";
import type { PackingItem, Person } from "@/lib/database.types";
import { guessCategory } from "./categories";
import { layOutPacking, pocketNames, toPackingView, whatIsLeft } from "./group";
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

  it("reads a number written as a word", () => {
    expect(parseQuickAdd("two scarves, Three wool socks, one-piece")).toEqual([
      { name: "Scarves", quantity: 2 },
      { name: "Wool socks", quantity: 3 },
      { name: "One-piece", quantity: 1 },
    ]);
  });
});

describe("layOutPacking", () => {
  const thing = (name: string, rest: Partial<PackingItem> = {}): PackingItem =>
    ({
      id: name,
      name,
      category: "clothing",
      person_id: null,
      bag: null,
      pocket: null,
      packed: false,
      ...rest,
    }) as PackingItem;
  const maya = { id: "maya", name: "Maya" } as Person;
  const items = [
    thing("Dress", { bag: "Carry-on", pocket: "Garment sleeve" }),
    thing("Boots", { bag: "Carry-on", person_id: "maya" }),
    thing("Coat", { bag: "Carry-on", packed: true }),
    thing("Hoops", { bag: "Carry-on", pocket: "Front pocket", packed: true }),
    thing("Charger", { bag: "Tote", category: "electronics" }),
    thing("Umbrella"),
  ];

  it("by bag: the pile with no bag first, then each bag split by pocket", () => {
    const blocks = layOutPacking(items, "bags", [maya]);
    expect(blocks.map((b) => [b.label, b.bag, b.left, b.total])).toEqual([
      ["Not in a bag yet", null, 1, 1],
      ["Carry-on", "Carry-on", 2, 4],
      ["Tote", "Tote", 1, 1],
    ]);
    expect(
      blocks[1].sections.map((s) => [s.label, s.items.map((i) => i.name)]),
    ).toEqual([
      [null, ["Boots", "Coat"]],
      ["Front pocket", ["Hoops"]],
      ["Garment sleeve", ["Dress"]],
    ]);
  });

  it("by person: each person, then what is shared", () => {
    const blocks = layOutPacking(items, "people", [maya]);
    expect(blocks.map((b) => [b.label, b.total])).toEqual([
      ["Maya", 1],
      ["Shared", 5],
    ]);
  });

  it("as a list: one group per category that has something", () => {
    const blocks = layOutPacking(items, "list", [maya]);
    expect(blocks.map((b) => [b.label, b.total])).toEqual([
      ["Clothing", 5],
      ["Electronics", 1],
    ]);
  });

  it("knows each bag's pockets", () => {
    expect(pocketNames(items)).toEqual({
      "Carry-on": ["Front pocket", "Garment sleeve"],
    });
  });

  it("names what is left, essentials first", () => {
    const left = [
      thing("Socks"),
      thing("Charger", { category: "electronics" }),
      thing("Passport", { category: "documents" }),
      thing("Vitamins", { category: "health" }),
      thing("Coat", { packed: true }),
      thing("Boots"),
    ];
    expect(whatIsLeft(left)).toBe("Passport, Vitamins, Charger and 2 more");
    expect(whatIsLeft(left.slice(0, 2))).toBe("Charger, Socks");
    expect(whatIsLeft([thing("Coat", { packed: true })])).toBeNull();
  });

  it("falls back to the list for an unknown view", () => {
    expect(toPackingView("bags")).toBe("bags");
    expect(toPackingView("nonsense")).toBe("list");
    expect(toPackingView(undefined)).toBe("list");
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
