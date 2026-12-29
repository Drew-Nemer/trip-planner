import { describe, expect, test } from "vitest";
import type { PackingCategory } from "@/lib/database.types";
import {
  fan,
  isPiled,
  layPiles,
  pileLabel,
  pileNamed,
  pileOf,
  pilesOf,
} from "./piles";

const thing = (name: string, category: PackingCategory = "clothing") => ({
  name,
  category,
  slot: null,
});

describe("pileOf", () => {
  test.each([
    ["Camel coat", "coats"],
    ["Denim jacket", "coats"],
    ["Blazer", "coats"],
    ["Red cardigan", "sweaters"],
    ["Navy hoodie", "sweaters"],
    ["Fleece", "sweaters"],
    ["Black turtleneck", "sweaters"],
    ["Velvet dress", "dresses"],
    ["Blue jeans", "bottoms"],
    ["Plaid skirt", "bottoms"],
    ["White T-shirt", "tops"],
    ["Silk blouse", "tops"],
    ["Pajamas", "sleepwear"],
    ["Swimsuit", "swim"],
    ["Wool socks", "underwear"],
    ["Pantyhose", "underwear"],
  ])("%s goes with the %s", (name, pile) => {
    expect(pileOf(thing(name))).toBe(pile);
  });

  test("things that are not worn go by what they are for", () => {
    expect(pileOf(thing("Necklace", "accessories"))).toBe("jewelry");
    expect(pileOf(thing("Plaid scarf", "accessories"))).toBe("accessories");
    expect(pileOf(thing("Shampoo", "toiletries"))).toBe("toiletries");
    expect(pileOf(thing("Board game", "other"))).toBe("extras");
  });
});

describe("pilesOf", () => {
  const labels = (items: ReturnType<typeof thing>[], most = 12) =>
    pilesOf(items, most).map(({ label, items }) => `${label} ${items.length}`);

  test("clothes lie at the back, whatever was packed first", () => {
    expect(
      labels([thing("Boots", "shoes"), thing("Tee"), thing("Wool coat")]),
    ).toEqual(["Coats 1", "Tops 1", "Shoes 1"]);
  });

  test("medicine keeps its own name, however little there is", () => {
    const items = [
      thing("Ibuprofen", "health"),
      thing("Passport", "documents"),
      thing("Skis", "gear"),
      thing("Charger", "electronics"),
      thing("Lipstick", "beauty"),
    ];
    expect(labels(items)).toEqual(["Health 1", "Extras 4"]);
    expect(labels(items, 1)).toEqual(["Health 1", "Extras 4"]);
  });

  test("trousers, skirts, or both", () => {
    const [jeans, skirt] = [thing("Jeans"), thing("Mini skirt")];
    expect(labels([jeans, jeans])).toEqual(["Trousers 2"]);
    expect(labels([skirt])).toEqual(["Skirts 1"]);
    expect(labels([jeans, skirt])).toEqual(["Bottoms 2"]);
  });

  test("swimwear, or sportswear with it", () => {
    const swimsuit = thing("Swimsuit");
    expect(labels([swimsuit])).toEqual(["Swimwear 1"]);
    expect(labels([swimsuit, thing("Gym clothes")])).toEqual(["Sportswear 2"]);
  });

  test("single things that are not clothes lie together", () => {
    const passport = thing("Passport", "documents");
    const charger = thing("Charger", "electronics");
    expect(labels([passport])).toEqual(["Documents 1"]);
    expect(labels([passport, charger])).toEqual(["Extras 2"]);
    expect(labels([passport, charger, charger])).toEqual([
      "Electronics 2",
      "Documents 1",
    ]);
  });

  test("never more piles than there is room for, and nothing gets lost", () => {
    const all = [
      ...["Coat", "Sweater", "Dress", "Jeans", "Tee", "Pajamas"].map((name) =>
        thing(name),
      ),
      ...["Swimsuit", "Socks"].map((name) => thing(name)),
      ...["shoes", "accessories", "toiletries", "beauty"].flatMap((kind) => [
        thing("Thing", kind as PackingCategory),
        thing("Thing", kind as PackingCategory),
      ]),
    ];
    const piles = pilesOf(all, 7);
    expect(piles).toHaveLength(7);
    expect(piles.flatMap(({ items }) => items)).toHaveLength(all.length);
    expect(piles[0].label).toBe("Coats");
  });
});

describe("the open pile", () => {
  const items = [
    thing("Passport", "documents"),
    thing("Kindle", "electronics"),
  ];

  test("stays open when its kind would now be part of Extras", () => {
    const open = pileNamed("electronics", pilesOf(items, 12));
    expect(open?.label).toBe("Electronics");
    expect(open?.items.map(({ name }) => name)).toEqual(["Kindle"]);
  });

  test("stays open when its last thing was taken out", () => {
    expect(pileNamed("coats", [])).toEqual({
      key: "coats",
      label: "Coats",
      kinds: ["coats"],
      items: [],
    });
  });

  test("is none for anything else in the address", () => {
    expect(pileNamed(null, [])).toBeNull();
    expect(pileNamed("toString", [])).toBeNull();
    expect(pileLabel("nonsense", items)).toBeNull();
  });
});

test("piles come with the sixteenth thing and stay for a few taken out", () => {
  const piles = (...counts: number[]) =>
    counts.map((length) => ({ items: Array.from({ length }) }));
  expect(isPiled(piles(5, 5, 3, 2))).toBe(false);
  expect(isPiled(piles(5, 5, 3, 3))).toBe(true);
  expect(isPiled(piles(5, 5, 2, 1), true)).toBe(true);
  expect(isPiled(piles(5, 4, 1, 1), true)).toBe(false);
  // What is all of one or two kinds is spread out, unless it is a lot.
  expect(isPiled(piles(14, 5))).toBe(false);
  expect(isPiled(piles(24, 6))).toBe(true);
});

const PHONE = { width: 302, height: 240, scale: 1, piles: 4, organizers: 3 };

describe("layPiles", () => {
  test.each([
    [4, 0],
    [7, 0],
    [12, 0],
    [4, 6],
    [6, 7],
    [1, 1],
  ])("%i piles and %i organizers stay inside, side by side", (some, more) => {
    const { piles, organizers } = layPiles(some, more, PHONE);
    expect([piles.length, organizers.length]).toEqual([some, more]);
    const cells = [...piles, ...organizers];
    for (const { x, y, w, h } of cells) {
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x + w).toBeLessThanOrEqual(PHONE.width + 0.01);
      expect(y + h).toBeLessThanOrEqual(PHONE.height + 0.01);
      // Room for a thumb.
      expect(Math.min(w, h)).toBeGreaterThanOrEqual(44);
    }
    for (const [at, a] of cells.entries()) {
      for (const b of cells.slice(at + 1)) {
        const apart =
          a.x + a.w <= b.x + 0.01 ||
          b.x + b.w <= a.x + 0.01 ||
          a.y + a.h <= b.y + 0.01;
        expect(apart).toBe(true);
      }
    }
  });
});

describe("fan", () => {
  const cell = { x: 80, y: 0, w: 76, h: 110 };
  const coat = (id: string) => ({ id, w: 58, h: 125 });

  test("shows the three newest, the last one in front and at the left", () => {
    const things = fan(["a", "b", "c", "d"].map(coat), cell, 1);
    expect(things.map(({ id }) => id)).toEqual(["b", "c", "d"]);
    expect(things[2].x).toBeLessThan(things[0].x);
  });

  test("stays in its place", () => {
    for (const { x, y, w, h } of fan(["a", "b", "c"].map(coat), cell, 1.6)) {
      expect(x).toBeGreaterThanOrEqual(cell.x);
      expect(x + w).toBeLessThanOrEqual(cell.x + cell.w + 0.01);
      expect(y + h).toBeLessThanOrEqual(cell.h + 0.01);
    }
  });

  test("an empty pile shows nothing", () => {
    expect(fan([], cell, 1)).toEqual([]);
  });
});
