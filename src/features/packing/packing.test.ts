import { describe, expect, it } from "vitest";
import type { PackingItem, Person } from "@/lib/database.types";
import {
  asPacked,
  type BagOnTrip,
  bagInWords,
  guessBagKind,
  insideOf,
  newBag,
  parsePockets,
  readKind,
  sortBags,
  standing,
} from "./bags";
import { guessCategory } from "./categories";
import { detailsFor, detailsOf, detailTags } from "./details";
import { OUT, PACKED, placeAt, readDrop, SHELF, trayOf } from "./drop";
import {
  filterByShow,
  layOutPacking,
  toPackingShow,
  toPackingSort,
  whatIsLeft,
} from "./group";
import { parseQuickAdd } from "./quick-add";
import { listNamed, readyLists, STARTERS, typedAs } from "./starters";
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
      bag_id: null,
      bag: null,
      pocket: null,
      packed: false,
      details: {},
      created_at: "2026-12-28T12:00:00Z",
      ...rest,
    }) as PackingItem;
  const maya = { id: "maya", name: "Maya" } as Person;
  const bag = (id: string, name: string, rest: Partial<BagOnTrip> = {}) =>
    ({
      id,
      name,
      person_id: null,
      kind: "suitcase",
      pockets: [],
      inside: null,
      ...rest,
    }) as BagOnTrip;
  const carryOn = bag("carry-on", "Carry-on", {
    pockets: ["Garment sleeve", "Front pocket"],
  });
  const tote = bag("tote", "Tote");
  const duffel = bag("duffel", "Duffel", { person_id: "maya" });
  const inCarryOn = { bag_id: "carry-on", bag: "Carry-on" };
  const items = [
    thing("Dress", { ...inCarryOn, pocket: "Garment sleeve" }),
    thing("Boots", { ...inCarryOn, person_id: "maya" }),
    thing("Coat", { ...inCarryOn, packed: true }),
    thing("Hoops", { ...inCarryOn, pocket: "Front pocket", packed: true }),
    thing("Charger", { bag_id: "tote", bag: "Tote", category: "electronics" }),
    thing("Umbrella"),
  ];

  it("by bag: the pile with no bag first, then each bag split by pocket", () => {
    const blocks = layOutPacking(items, "bags", [maya], {
      bags: [tote, carryOn],
    });
    expect(blocks.map((b) => [b.label, b.bag?.id, b.left, b.total])).toEqual([
      ["No bag yet", undefined, 1, 1],
      ["Carry-on", "carry-on", 2, 4],
      ["Tote", "tote", 1, 1],
    ]);
    // Pockets come in the bag's own order, not the alphabet's.
    expect(
      blocks[1].sections.map((s) => [s.label, s.items.map((i) => i.name)]),
    ).toEqual([
      [null, ["Boots", "Coat"]],
      ["Garment sleeve", ["Dress"]],
      ["Front pocket", ["Hoops"]],
    ]);
  });

  it("by bag: an empty bag still shows, a person's bags before shared ones", () => {
    const blocks = layOutPacking(items, "bags", [maya], {
      bags: [tote, carryOn, duffel],
    });
    expect(blocks.map((b) => [b.label, b.total])).toEqual([
      ["No bag yet", 1],
      ["Duffel", 0],
      ["Carry-on", 4],
      ["Tote", 1],
    ]);
  });

  it("by bag: a thing whose bag is not coming waits in the pile", () => {
    const blocks = layOutPacking(items, "bags", [maya], { bags: [carryOn] });
    // In the order of a list: what is worn, then what is plugged in.
    expect(blocks[0].sections[0].items.map((i) => i.name)).toEqual([
      "Umbrella",
      "Charger",
    ]);
  });

  it("shows everything, what is left, what is packed, or what has no bag", () => {
    const names = (show: Parameters<typeof filterByShow>[1]) =>
      filterByShow(items, show).map((i) => i.name);
    expect(names("all")).toHaveLength(6);
    expect(names("left")).toEqual(["Dress", "Boots", "Charger", "Umbrella"]);
    expect(names("packed")).toEqual(["Coat", "Hoops"]);
    expect(names("loose")).toEqual(["Umbrella"]);
    expect(toPackingShow("nonsense")).toBe("all");
    expect(toPackingSort(undefined)).toBe("left");
  });

  it("orders a group by what is left, by name, or newest first", () => {
    const mixed = [
      thing("Socks", { packed: true, created_at: "2026-12-28T12:03:00Z" }),
      thing("Belt", { created_at: "2026-12-28T12:01:00Z" }),
      thing("Hat", { created_at: "2026-12-28T12:02:00Z" }),
    ];
    const order = (sort: "left" | "name" | "new") =>
      layOutPacking(mixed, "people", [], { sort })[0].sections[0].items.map(
        (i) => i.name,
      );
    expect(order("left")).toEqual(["Belt", "Hat", "Socks"]);
    expect(order("name")).toEqual(["Belt", "Hat", "Socks"]);
    expect(order("new")).toEqual(["Socks", "Hat", "Belt"]);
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
      "Documents and money",
      "Health",
      "Clothing",
      "Makeup",
      "Electronics",
    ]);
  });

  it("as a list: alike things together under one heading, the unknown last", () => {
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
      [
        null,
        ["Bras", "Socks", "Tights", "Jeans", "Mystery thing", "Pantyhose"],
      ],
    ]);
  });

  it("reads a bag's kind from its name and tidies typed pockets", () => {
    expect(guessBagKind("Blue backpack")).toBe("backpack");
    expect(guessBagKind("carry-on")).toBe("carry_on");
    expect(guessBagKind("Makeup bag")).toBe("toiletry");
    expect(guessBagKind("Big one")).toBe("suitcase");
    expect(guessBagKind("Ziploc for liquids")).toBe("zip_bag");
    expect(guessBagKind("Blue packing cube")).toBe("cube");
    expect(guessBagKind("Shoe bag")).toBe("shoe_bag");
    // However a kind was written down, the bag keeps its own picture.
    expect(readKind("carry-on")).toBe("carry_on");
    expect(readKind("hatbox")).toBe("other");
    expect(parsePockets(" Lid, front pocket,, lid ; Shoe bag ")).toEqual([
      "Lid",
      "front pocket",
      "Shoe bag",
    ]);
  });

  it("keeps only the facts that fit the kind of thing", () => {
    const all = { when: "morning", keep_close: true, charge: true } as const;
    expect(detailsFor("health", all)).toEqual({
      when: "morning",
      keep_close: true,
    });
    expect(detailsFor("clothing", all)).toEqual({});
    expect(detailsFor("electronics", { ...all, last: true })).toEqual({
      keep_close: true,
      charge: true,
      last: true,
    });
    // Whatever is stored, an item reads safely.
    expect(detailsOf({ details: { when: "noon", other: 1 } })).toEqual({});
    expect(
      detailsOf({
        details: { for: " Theo ", spot: "safe", charge: "yes", last: true },
      }),
    ).toEqual({ for: "Theo", spot: "safe", last: true });
    expect(detailsOf({ details: { for: "x".repeat(41) } })).toEqual({});
    expect(
      detailTags({ category: "health", details: { when: "both", last: true } }),
    ).toEqual(["Morning and evening", "Last thing"]);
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
    // What it is made of or looks like is not what it is.
    ["Blush pink dress", "clothing", "dresses"],
    ["Black Watch plaid skirt", "clothing", "bottoms"],
    ["Blanket coat", "clothing", "layers"],
    // The words that fit most of the name win.
    ["Prescription glasses", "accessories", "glasses"],
    ["Prescription sunglasses", "accessories", "glasses"],
    ["Prescription", "health", "medication"],
    ["Contact lenses", "health", "contacts"],
    ["Contacts", "health", "contacts"],
    ["Hair ties", "beauty", "hair-care"],
    ["Leave in conditioner", "beauty", "hair-care"],
    ["Conditioner", "toiletries", "hair-wash"],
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

describe("listNamed", () => {
  it("finds the list whose name is being typed", () => {
    const named = (typed: string) => listNamed(typed, 4)?.label;
    expect(named("toiletries")).toBe("Toiletries");
    expect(named("Toil")).toBe("Toiletries");
    expect(named("makeup")).toBe("Makeup");
    expect(named("road trip")).toBe("Road trip");
  });

  it("leaves things to pack alone", () => {
    for (const typed of ["to", "the", "and", "toiletry bag", "beach towel"])
      expect(listNamed(typed, 4), typed).toBeNull();
  });
});

describe("readyLists", () => {
  const all = (days: number) => {
    const { groups, kits } = readyLists(days);
    return [...kits, ...groups];
  };

  it("offers more of the daily things for a longer trip", () => {
    const socks = (days: number) =>
      readyLists(days)
        .kits.find((kit) => kit.key === "basics")
        ?.offers.find((offer) => offer.name === "Socks")?.quantity ?? 0;
    expect(socks(5)).toBeGreaterThan(socks(2));
  });

  it("says every thing the way the add box reads it back", () => {
    for (const list of all(5)) {
      expect(parseQuickAdd(typedAs(list.offers))).toEqual(
        list.offers.map(({ name, quantity }) => ({ name, quantity })),
      );
    }
  });

  it("names each thing once per list, and never offers only extras", () => {
    for (const list of all(3)) {
      const names = list.offers.map((offer) => offer.name.toLowerCase());
      expect(new Set(names).size).toBe(names.length);
      expect(list.offers.some((offer) => !offer.extra)).toBe(true);
    }
  });
});

describe("bags in a bag", () => {
  const saved = (id: string, kind: string, name = id) =>
    ({ id, kind, name, person_id: null, color: null }) as BagOnTrip;
  const bags = [
    saved("a-cube", "cube"),
    saved("case", "suitcase"),
    saved("duffel", "duffel"),
    saved("wash", "toiletry"),
  ];
  const coming = (rows: Record<string, string | null>) =>
    asPacked(
      bags,
      Object.entries(rows).map(([bag_id, inside]) => ({ bag_id, inside })),
    );
  const ids = (some: { id: string }[]) => some.map(({ id }) => id);

  it("lists the small bags right after the one they lie in", () => {
    const onTrip = coming({
      case: null,
      duffel: null,
      wash: "duffel",
      "a-cube": "case",
    });
    expect(ids(sortBags(onTrip, []))).toEqual([
      "case",
      "a-cube",
      "duffel",
      "wash",
    ]);
    expect(ids(standing(onTrip))).toEqual(["case", "duffel"]);
    expect(ids(insideOf(onTrip, "duffel"))).toEqual(["wash"]);
  });

  it("lets one go by itself when it cannot lie where it is said to", () => {
    // A bag that stays home, a small bag, and a suitcase in a duffel.
    expect(ids(standing(coming({ wash: "case" })))).toEqual(["wash"]);
    expect(ids(standing(coming({ wash: "a-cube", "a-cube": null })))).toEqual([
      "a-cube",
      "wash",
    ]);
    expect(ids(standing(coming({ case: "duffel", duffel: null })))).toEqual([
      "case",
      "duffel",
    ]);
  });

  it("folds a garment bag into a suitcase, and puts no bag in it", () => {
    const suits = saved("suits", "garment");
    const onTrip = (rows: Record<string, string | null>) =>
      asPacked(
        [...bags, suits],
        Object.entries(rows).map(([bag_id, inside]) => ({ bag_id, inside })),
      );
    expect(ids(standing(onTrip({ case: null, suits: "case" })))).toEqual([
      "case",
    ]);
    expect(
      ids(standing(onTrip({ suits: null, wash: "suits" }))).sort(),
    ).toEqual(["suits", "wash"]);
  });

  it("names a new one after its kind, and tells several apart", () => {
    const first = newBag("cube", []);
    expect(first).toMatchObject({ name: "Packing cube", color: "blue" });
    const second = newBag("cube", [first]);
    expect(second.name).toBe("Packing cube 2");
    expect(second.color).not.toBe(first.color);
  });

  it("tells a second carry-on apart from the first", () => {
    const first = newBag("carry_on", []);
    expect(first).toMatchObject({ name: "Carry-on", color: null });
    // A list brought over from elsewhere may write the kind with a dash.
    expect(newBag("carry_on", [{ ...first, kind: "carry-on" }])).toMatchObject({
      name: "Carry-on 2",
      color: "blue",
    });
  });
});

describe("bagInWords", () => {
  it("calls a bag by its kind, unless someone gave it a name", () => {
    expect(bagInWords({ name: "Suitcase" })).toBe("the suitcase");
    expect(bagInWords({ name: "Carry-on " })).toBe("the carry-on");
    expect(bagInWords({ name: "Big Blue" })).toBe("Big Blue");
  });
});

describe("placeAt", () => {
  it("takes what is let go over the tray for the bag it shows", () => {
    expect(placeAt(trayOf("duffel"))).toBe("duffel");
    expect(placeAt("duffel")).toBe("duffel");
    expect(placeAt(SHELF)).toBe(SHELF);
  });
});

describe("readDrop", () => {
  const loose = { bag_id: null, packed: false };
  const planned = { bag_id: "duffel", packed: false };
  const packed = { bag_id: "duffel", packed: true };

  it("packs a thing in the bag it is let go over", () => {
    const into = { does: "bag", bagId: "tote" };
    expect(readDrop(loose, "tote")).toEqual(into);
    expect(readDrop(packed, "tote")).toEqual(into);
  });

  it("ticks a thing carried to the bag it was planned for", () => {
    expect(readDrop(planned, "duffel")).toEqual({ does: "tick" });
    expect(readDrop(loose, PACKED)).toEqual({ does: "tick" });
    // The duffel lies in the suitcase, and that is where it was dropped.
    expect(readDrop(planned, "suitcase", "duffel")).not.toEqual({
      does: "tick",
    });
    expect(readDrop(planned, "suitcase", "suitcase")).toEqual({ does: "tick" });
    expect(readDrop(packed, "suitcase", "suitcase")).toEqual({
      does: "bag",
      bagId: "suitcase",
    });
  });

  it("does nothing when a thing is put back down where it was", () => {
    const nothing = { does: "nothing" };
    expect(readDrop(packed, "duffel")).toEqual(nothing);
    expect(readDrop(loose, OUT)).toEqual(nothing);
  });

  it("unticks a thing carried out to the shelf, and keeps its bag", () => {
    expect(readDrop(packed, SHELF)).toEqual({ does: "untick" });
    expect(readDrop(planned, SHELF)).toEqual({ does: "nothing" });
  });

  it("takes a thing out of its bag, or unticks one that had none", () => {
    expect(readDrop(planned, OUT)).toEqual({ does: "out" });
    expect(readDrop({ bag_id: null, packed: true }, OUT)).toEqual({
      does: "out",
    });
  });
});
