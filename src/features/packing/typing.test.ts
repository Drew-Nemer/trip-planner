import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import { parseQuickAdd } from "./quick-add";
import { findThings, isDraft, nameThings, readTyped } from "./typing";

const SUITCASE = { id: "suitcase", name: "Big suitcase" };
const TOTE = { id: "tote", name: "Tote" };

function thing(name: string, more: Partial<PackingItem> = {}): PackingItem {
  return {
    id: name,
    space_id: "s",
    trip_id: "t",
    name,
    category: "other",
    person_id: "ava",
    bag_id: SUITCASE.id,
    bag: SUITCASE.name,
    pocket: null,
    details: {},
    size: null,
    slot: null,
    look: null,
    quantity: 1,
    packed: false,
    packed_at: null,
    home: null,
    home_at: null,
    home_only: false,
    created_at: "2026-12-28T12:00:00Z",
    ...more,
  };
}

describe("finding a thing by a few letters", () => {
  const items = ["Leather belt", "Belt bag", "Umbrella", "Women’s robe"].map(
    (name) => thing(name),
  );
  const names = (typed: string) =>
    findThings(items, typed).map(({ name }) => name);

  it("looks at the start of every word", () => {
    expect(names("bel")).toEqual(["Leather belt", "Belt bag"]);
    expect(names("BELT B")).toEqual(["Belt bag"]);
  });

  it("does not find letters in the middle of a word", () => {
    expect(names("ella")).toEqual([]);
  });

  it("takes the words in any order, with others between them", () => {
    expect(names("belt lea")).toEqual(["Leather belt"]);
    expect(names("wom rob")).toEqual(["Women’s robe"]);
    expect(names("belt umb")).toEqual([]);
  });

  it("waits for a second letter", () => {
    expect(names("b")).toEqual([]);
    expect(names("  ")).toEqual([]);
  });

  it("takes either kind of apostrophe", () => {
    expect(names("women's")).toEqual(["Women’s robe"]);
  });
});

describe("typing things into a bag", () => {
  const type = (
    text: string,
    items: PackingItem[] = [],
    more: Partial<Parameters<typeof readTyped>[1]> = {},
  ) =>
    readTyped(parseQuickAdd(text), {
      items,
      owners: ["ava"],
      bag: SUITCASE,
      leg: "out",
      tripId: "t",
      ...more,
    });

  it("shows each new thing at once, meant for that bag and not packed", () => {
    const { fresh, changes } = type("3 socks, red scarf");
    expect(fresh.map(({ name, quantity }) => [name, quantity])).toEqual([
      ["Socks", 3],
      ["Red scarf", 1],
    ]);
    expect(changes.size).toBe(2);
    for (const item of fresh) {
      expect(isDraft(item.id)).toBe(true);
      expect(item).toMatchObject({ bag_id: "suitcase", packed: false });
    }
  });

  it("lists something typed twice on one line once", () => {
    expect(type("socks, socks").fresh).toHaveLength(1);
  });

  it("moves what is in another bag here, still ticked if it was", () => {
    const belt = thing("Belt", {
      bag_id: TOTE.id,
      bag: TOTE.name,
      packed: true,
    });
    const { fresh, moved, changes } = type("belt", [belt]);
    expect(fresh).toEqual([]);
    expect(moved).toEqual([belt]);
    expect(changes.get("Belt")).toMatchObject({ bag_id: "suitcase" });
    expect(changes.get("Belt")).not.toHaveProperty("packed");
  });

  it("says when it is here already, and only tops up the number", () => {
    const socks = thing("Socks", { quantity: 2 });
    expect(type("socks", [socks]).here).toEqual([socks]);
    expect(type("socks", [socks]).changes.size).toBe(0);
    expect(type("5 socks", [socks]).changes.get("Socks")).toEqual({
      quantity: 5,
    });
  });

  it("keeps one person's things apart from another's", () => {
    const his = thing("Belt", { person_id: "ben" });
    expect(type("belt", [his]).fresh).toHaveLength(1);
    expect(
      type("belt", [his], { owners: ["ava", "ben"] }).fresh.map(
        ({ person_id }) => person_id,
      ),
    ).toEqual(["ava"]);
  });

  it("on the way home adds what was got there, next to one that came along", () => {
    const shirt = thing("T-shirt");
    const { fresh } = type("t-shirt", [shirt], { leg: "home" });
    expect(fresh).toHaveLength(1);
    expect(fresh[0].home_only).toBe(true);
  });

  it("brings back what was not coming instead of listing it twice", () => {
    const boots = thing("Boots", { home: "left" });
    const { fresh, back, changes } = type("boots", [], { gone: [boots] });
    expect(fresh).toEqual([]);
    expect(back).toEqual([boots]);
    // Whole, because it is not among the things on screen.
    expect(changes.get("Boots")).toMatchObject({
      name: "Boots",
      bag_id: "suitcase",
    });
  });

  it("without a bag it only goes on the list", () => {
    const belt = thing("Belt", { bag_id: TOTE.id, bag: TOTE.name });
    const { fresh, here, moved } = type("belt, hat", [belt], { bag: null });
    expect(fresh[0]).toMatchObject({ name: "Hat", bag_id: null });
    expect(here).toEqual([belt]);
    expect(moved).toEqual([]);
  });
});

describe("one and many", () => {
  const read = (line: string, items: PackingItem[], leg: "out" | "home") =>
    readTyped(parseQuickAdd(line), {
      items,
      owners: ["ava"],
      bag: SUITCASE,
      leg,
      tripId: "t",
    });

  it("knows a thing whether it is one or many", () => {
    for (const [listed, typed] of [
      ["Phone chargers", "phone charger"],
      ["Toothbrush", "Toothbrushes"],
      ["Black dress", "black dresses"],
    ]) {
      const { fresh, here } = read(typed, [thing(listed)], "out");
      expect(fresh).toEqual([]);
      expect(here.map(({ name }) => name)).toEqual([listed]);
    }
    expect(read("glass", [thing("Grass")], "out").fresh).toHaveLength(1);
  });

  it("keeps a gift for each person apart", () => {
    const forDad = thing("Mug", { home_only: true, details: { for: "Dad" } });
    const { fresh, here } = read("mug for Mom, mug for Dad", [forDad], "home");
    expect(fresh.map(({ name, details }) => [name, details])).toEqual([
      ["Mug", { for: "Mom" }],
    ]);
    expect(here).toEqual([forDad]);
  });
});

describe("nameThings", () => {
  const some = (name: string, quantity = 1) => ({ name, quantity });

  it("names each thing with its number", () => {
    expect(nameThings([some("Dress")])).toBe("Dress");
    expect(nameThings([some("Ski socks", 3), some("Hoodies", 2)])).toBe(
      "Ski socks ×3 and Hoodies ×2",
    );
  });

  it("counts the rest of a long list", () => {
    const many = ["A", "B", "C", "D", "E", "F"].map((name) => some(name));
    expect(nameThings(many)).toMatch(/^A, B, C, D.* and 2 more$/);
  });
});
