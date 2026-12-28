import { describe, expect, it } from "vitest";
import type { PackingItem, Person } from "@/lib/database.types";
import { guessCategory } from "./categories";
import { layOutPacking, pocketNames, toPackingView, whatIsLeft } from "./group";
import { parseQuickAdd } from "./quick-add";
import { STARTERS } from "./starters";
import { fileItem, PACKING_KINDS, suggestPacking } from "./words";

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

  it("as a list: essentials first, then from the body outward", () => {
    const blocks = layOutPacking(
      [
        thing("Charger", { category: "electronics" }),
        thing("Mascara", { category: "beauty" }),
        thing("Socks"),
        thing("Vitamins", { category: "health" }),
        thing("Passport", { category: "documents" }),
      ],
      "list",
      [],
    );
    expect(blocks.map((b) => b.label)).toEqual([
      "Documents & money",
      "Health",
      "Clothing",
      "Beauty & hair",
      "Electronics",
    ]);
  });

  it("as a list: a long category is split into its kinds, the unknown last", () => {
    const [clothing] = layOutPacking(
      [
        thing("Jeans"),
        thing("Tights"),
        thing("Mystery thing"),
        thing("Socks"),
        thing("Pantyhose", { packed: true }),
        thing("Bras"),
      ],
      "list",
      [],
    );
    expect(
      clothing.sections.map((s) => [s.label, s.items.map((i) => i.name)]),
    ).toEqual([
      ["Underwear and hosiery", ["Bras", "Socks", "Tights", "Pantyhose"]],
      ["Bottoms", ["Jeans"]],
      ["Other", ["Mystery thing"]],
    ]);
  });

  it("as a list: a short category, or one kind of thing, stays flat", () => {
    const flat = (names: string[]) =>
      layOutPacking(
        names.map((name) => thing(name)),
        "list",
        [],
      )[0].sections.map((s) => s.label);
    expect(flat(["Socks", "Jeans", "Dress", "Coat", "Pajamas"])).toEqual([
      null,
    ]);
    expect(
      flat(["Socks", "Bras", "Tights", "Slip", "Thong", "Camisole"]),
    ).toEqual([null]);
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

describe("fileItem", () => {
  it.each([
    // What Drew asked for by name.
    ["Pantyhose", "clothing", "underwear"],
    ["pantyos", "clothing", "underwear"],
    ["Panty hose", "clothing", "underwear"],
    ["Nylons", "clothing", "underwear"],
    ["Black tights", "clothing", "underwear"],
    ["Shapewear", "clothing", "underwear"],
    ["Spanx", "clothing", "underwear"],
    ["Bras", "clothing", "underwear"],
    ["Strapless bra", "clothing", "underwear"],
    ["Underwear", "clothing", "underwear"],
    ["Panties", "clothing", "underwear"],
    ["Slip", "clothing", "underwear"],
    ["Toiletry bag", "toiletries", "shower"],
    ["Toiletries", "toiletries", "shower"],
    ["Blow dryer", "beauty", "hair-tools"],
    ["Hair dryer", "beauty", "hair-tools"],
    ["Diffuser", "beauty", "hair-tools"],
    ["Curling iron", "beauty", "hair-tools"],
    ["Flat iron", "beauty", "hair-tools"],
    ["Hairbrush", "beauty", "hair-tools"],
    ["Medication", "health", "medication"],
    ["Meds", "health", "medication"],
    ["Allergy pills", "health", "medication"],
    ["Tylenol", "health", "medication"],
    ["Glasses", "accessories", "glasses"],
    ["Reading glasses", "accessories", "glasses"],
    ["Glasses case", "accessories", "glasses"],
    ["Sunglasses", "accessories", "glasses"],
    // The words that fit most of the name win.
    ["Prescription glasses", "accessories", "glasses"],
    ["Prescription sunglasses", "accessories", "glasses"],
    ["Prescription", "health", "medication"],
    ["Contact lenses", "health", "contacts"],
    ["Contacts", "health", "contacts"],
    ["Hair ties", "beauty", "hair-care"],
    ["Leave in conditioner", "beauty", "hair-care"],
    ["Conditioner", "toiletries", "shower"],
    ["Makeup brush", "beauty", "makeup"],
    ["Eyelash curler", "beauty", "makeup"],
    ["Toothbrush", "toiletries", "teeth"],
    ["Retainer", "toiletries", "teeth"],
    ["Cotton pads", "toiletries", "skin"],
    ["Pads", "toiletries", "period"],
    ["Period underwear", "toiletries", "period"],
    ["Heating pad", "health", "first-aid"],
    ["iPad", "electronics", "devices"],
    ["Ring light", "electronics", "devices"],
    ["Gold ring", "accessories", "jewelry"],
    ["Watch charger", "electronics", "chargers"],
    ["Phone charger", "electronics", "chargers"],
    ["Pajama top", "clothing", "sleepwear"],
    ["Bikini top", "clothing", "swim"],
    ["Short sleeve shirt", "clothing", "tops"],
    ["Ski jacket", "clothing", "layers"],
    ["Ski hat", "accessories", "warm"],
    ["Scarves", "accessories", "warm"],
    ["Slippers", "shoes", "shoes"],
    ["Sleeping bag", "gear", "gear"],
    ["Travel pillow", "gear", "gear"],
    ["Insurance card", "documents", "id"],
    ["Driver’s license", "documents", "id"],
  ])("files %s under %s, %s", (name, category, kind) => {
    expect(fileItem(name)).toEqual({ category, kind });
  });

  it("files every name it offers where that name is listed", () => {
    for (const kind of PACKING_KINDS) {
      for (const name of kind.offer) {
        expect([name, fileItem(name)]).toEqual([
          name,
          { category: kind.category, kind: kind.key },
        ]);
      }
    }
  });

  it("does not know what it does not know", () => {
    expect(fileItem("Something odd")).toEqual({
      category: "other",
      kind: null,
    });
  });
});

describe("suggestPacking", () => {
  it("offers names that start with what was typed, then other fits", () => {
    expect(suggestPacking("pan")).toEqual([
      "Pantyhose",
      "Pants",
      "Panty liners",
      "Underwear",
    ]);
    expect(suggestPacking("gla")).toEqual([
      "Glasses",
      "Glasses case",
      "Reading glasses",
      "Sunglasses",
    ]);
  });

  it("knows other names and misspellings", () => {
    expect(suggestPacking("nyl")).toEqual(["Pantyhose"]);
    expect(suggestPacking("pantyo")).toEqual(["Pantyhose"]);
    expect(suggestPacking("hair dr")).toEqual(["Blow dryer"]);
    expect(suggestPacking("meds")).toEqual(["Medication"]);
    expect(suggestPacking("shades")).toEqual(["Sunglasses"]);
  });

  it("waits for two letters and stops at five guesses", () => {
    expect(suggestPacking("p")).toEqual([]);
    expect(suggestPacking("  ")).toEqual([]);
    expect(suggestPacking("co")).toHaveLength(5);
  });

  it("does not offer what is already typed in full", () => {
    expect(suggestPacking("pantyhose")).toEqual([]);
  });
});

describe("starter sets", () => {
  it("files every thing in a set somewhere, with no name twice", () => {
    for (const starter of STARTERS) {
      const names = starter.items.map((item) => item.name);
      expect(new Set(names).size).toBe(names.length);
      for (const item of starter.items) {
        expect([item.name, item.category]).not.toEqual([item.name, "other"]);
      }
    }
  });

  it("covers what Drew asked for", () => {
    const all = STARTERS.flatMap((starter) =>
      starter.items.map((item) => item.name),
    );
    for (const name of [
      "Pantyhose",
      "Shapewear",
      "Underwear",
      "Bras",
      "Blow dryer",
      "Medication",
      "Glasses",
      "Sunglasses",
    ]) {
      expect(all).toContain(name);
    }
  });
});
