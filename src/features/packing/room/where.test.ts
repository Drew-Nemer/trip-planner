import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import type { BagOnTrip } from "../bags";
import { fileItem } from "../words";
import {
  bagsToAsk,
  closenessOf,
  guessBag,
  isDone,
  staysIn,
  sureBagFor,
  waitsFor,
} from "./where";

const bag = (
  id: string,
  kind: string,
  person_id: string | null = null,
  inside: string | null = null,
) => ({ id, kind, person_id, inside });
const suitcase = bag("suitcase", "suitcase", "ava");
const shared = bag("shared", "toiletry");
const hers = bag("hers", "toiletry", "ava");
const his = bag("his", "toiletry", "ben");

describe("guessBag", () => {
  it("sends a toothbrush to the toiletry bag, and a sweater not", () => {
    const bags = [suitcase, shared];
    expect(guessBag("Toothbrush", suitcase, bags, "ava")).toBe(shared);
    expect(guessBag("Toothbrush", null, bags, null)).toBe(shared);
    expect(guessBag("Wool sweater", suitcase, bags, "ava")).toBe(suitcase);
    expect(guessBag("Wool sweater", null, bags, null)).toBe(null);
  });

  it("takes someone's own before a shared one, and never another person's", () => {
    const bags = [suitcase, his, shared, hers];
    expect(guessBag("Toothpaste", suitcase, bags, "ava")).toBe(hers);
    expect(guessBag("Toothpaste", suitcase, bags, null)).toBe(hers);
    expect(guessBag("Toothpaste", suitcase, [suitcase, his], "ava")).toBe(
      suitcase,
    );
  });

  it("leaves everything typed into a toiletry bag there", () => {
    expect(guessBag("Phone charger", hers, [suitcase, hers], "ava")).toBe(hers);
  });

  it("sends shoes, earrings and shampoo to the small bags made for them", () => {
    const shoes = bag("shoes", "shoe_bag", "ava", "suitcase");
    const gems = bag("gems", "jewelry", "ava", "suitcase");
    const zip = bag("zip", "zip_bag", "ava", "suitcase");
    const cube = bag("cube", "cube", "ava", "suitcase");
    const bags = [suitcase, shoes, gems, zip, cube];
    const into = (name: string) => guessBag(name, suitcase, bags, "ava");
    expect(into("Running shoes")).toBe(shoes);
    expect(into("Pearl earrings")).toBe(gems);
    expect(into("Shampoo")).toBe(zip);
    expect(into("Wool sweater")).toBe(suitcase);
    expect(into("Belt")).toBe(suitcase);
  });

  it("hangs what is worn to dress up in the garment bag", () => {
    const suits = bag("suits", "garment", "ava");
    const bags = [suitcase, suits];
    const into = (name: string) => guessBag(name, suitcase, bags, "ava");
    for (const name of [
      "Black suit",
      "Tuxedo",
      "Silk tie",
      "White dress shirt",
      "Evening gown",
      "Dress shoes",
    ]) {
      expect(into(name), name).toBe(suits);
    }
    for (const name of [
      "Swim suit",
      "Bathing suit",
      "Zip ties",
      "Dressing gown",
      "Wool sweater",
      "Jeans",
    ]) {
      expect(into(name), name).toBe(suitcase);
    }
  });

  it("takes the small bag in the open bag, not one in another suitcase", () => {
    const other = bag("other", "suitcase", "ava");
    const there = bag("there", "toiletry", "ava", "other");
    const here = bag("here", "zip_bag", "ava", "suitcase");
    expect(
      guessBag("Shampoo", suitcase, [suitcase, other, there, here], "ava"),
    ).toBe(here);
    expect(guessBag("Shampoo", suitcase, [suitcase, other, there], "ava")).toBe(
      suitcase,
    );
  });
});

describe("sureBagFor", () => {
  const dress = { name: "Black dress", person_id: "ava" };

  it("is the one suitcase there is, or the small bag in it", () => {
    const pouch = bag("pouch", "toiletry", "ava", "suitcase");
    expect(sureBagFor(dress, [suitcase, pouch])).toBe(suitcase);
    expect(
      sureBagFor({ name: "Toothbrush", person_id: "ava" }, [suitcase, pouch]),
    ).toBe(pouch);
  });

  it("never is another person's", () => {
    const bens = bag("bens", "suitcase", "ben");
    expect(sureBagFor(dress, [suitcase, bens])).toBe(suitcase);
    expect(sureBagFor(dress, [bens])).toBeNull();
  });

  it("is none where there is a choice, or no bag at all", () => {
    const tote = bag("tote", "tote");
    expect(sureBagFor(dress, [suitcase, tote])).toBeNull();
    expect(sureBagFor(dress, [])).toBeNull();
    expect(
      sureBagFor({ ...dress, person_id: null }, [
        suitcase,
        bag("bens", "suitcase", "ben"),
      ]),
    ).toBeNull();
  });
});

describe("a thing that could be in several bags", () => {
  const tote = bag("tote", "tote");
  const bens = bag("bens", "suitcase", "ben");
  const all = [suitcase, hers, bens, his, tote];
  const thing = (name: string, person_id: string | null = null) => ({
    name,
    person_id,
  });

  it("goes in the small bag made for it without a question", () => {
    expect(sureBagFor(thing("Toothbrush", "ava"), all)).toBe(hers);
    expect(sureBagFor(thing("Toothbrush", "ben"), all)).toBe(his);
    expect(sureBagFor(thing("Toothbrush"), all)).toBeNull();
    expect(sureBagFor(thing("Board game"), all)).toBeNull();
  });

  it("is asked about with the bags its owner may use", () => {
    expect(bagsToAsk([thing("Dress", "ava")], all)).toEqual([suitcase, tote]);
    expect(bagsToAsk([thing("Board game")], all)).toEqual([
      suitcase,
      bens,
      tote,
    ]);
    expect(bagsToAsk([thing("Toothbrush")], all)).toEqual(all);
  });

  it("is asked about together with others", () => {
    const both = [thing("Dress", "ava"), thing("Jeans", "ben")];
    expect(bagsToAsk(both, all)).toEqual([suitcase, bens, tote]);
  });

  it("can go in any bag where none is its owner's", () => {
    expect(bagsToAsk([thing("Dress", "ava")], [bens])).toEqual([bens]);
    expect(bagsToAsk([thing("Dress", "ava")], [hers])).toEqual([hers]);
  });
});

describe("waitsFor", () => {
  const thing = (name: string, more: Partial<PackingItem> = {}) =>
    ({
      id: name,
      name,
      bag_id: null,
      person_id: null,
      packed: false,
      ...more,
    }) as PackingItem;
  const names = (open: unknown, items: PackingItem[], bags: unknown[]) =>
    waitsFor(open as BagOnTrip, items, bags as BagOnTrip[]).map(
      ({ name }) => name,
    );

  it("keeps what was ticked before it had a bag", () => {
    const items = [
      thing("Gloves"),
      thing("Sunscreen", { packed: true }),
      thing("Jeans", { packed: true, bag_id: "suitcase" }),
    ];
    expect(names(suitcase, items, [suitcase])).toEqual(["Gloves", "Sunscreen"]);
  });

  it("leaves another person's things for that person's bag", () => {
    const items = [
      thing("Gloves", { person_id: "ben" }),
      thing("Scarf", { person_id: "ava" }),
      thing("Map"),
    ];
    expect(names(suitcase, items, [suitcase])).toEqual(["Scarf", "Map"]);
  });

  it("offers a small bag only what it is for", () => {
    const items = [thing("Toothbrush"), thing("Wool sweater")];
    expect(names(hers, items, [suitcase, hers])).toEqual(["Toothbrush"]);
  });
});

describe("staysIn", () => {
  const items = [{ name: "Shampoo", person_id: "ava", bag_id: "suitcase" }];
  const bags = [suitcase, hers];

  it("does not move what is typed once more to the bag made for it", () => {
    expect(guessBag("Shampoo", suitcase, bags, "ava")).toBe(hers);
    expect(staysIn("shampoo", suitcase, bags, items, "ava")).toBe(suitcase);
    expect(staysIn("shampoo", null, bags, items, "ava")).toBe(suitcase);
  });

  it("lets an open bag have it, and says nothing about other people's", () => {
    expect(staysIn("Shampoo", hers, bags, items, "ava")).toBeUndefined();
    expect(staysIn("Shampoo", null, bags, items, "ben")).toBeUndefined();
  });
});

describe("one answer to 'Which bag?' for alike things", () => {
  const close = (name: string) =>
    closenessOf({ name, category: fileItem(name).category });

  it("keeps apart what stays at hand and what is packed away", () => {
    for (const name of ["Passport", "Wallet", "iPhone", "Cables", "Medication"])
      expect(close(name), name).toBe("at-hand");
    for (const name of ["Red dress", "Boots", "Phone tripod", "Selfie stick"])
      expect(close(name), name).toBe("packed-away");
  });

  it("asks about a computer each time", () => {
    for (const name of ["Computer", "Laptop", "MacBook Pro"])
      expect(close(name), name).toBeNull();
    expect(close("Laptop charger")).toBe("at-hand");
  });
});

describe("isDone", () => {
  const suitcase = bag("suitcase", "suitcase", "ava") as BagOnTrip;
  const cube = bag("cube", "cube", "ava", "suitcase") as BagOnTrip;
  const bags = [suitcase, cube];
  const thing = (over: Partial<PackingItem>) =>
    ({
      ...fileItem("Wool sweater"),
      person_id: "ava",
      bag_id: "suitcase",
      packed: true,
      ...over,
    }) as PackingItem;

  it("is a bag with something in it and nothing left for it", () => {
    expect(isDone(suitcase, [], bags)).toBe(false);
    expect(isDone(suitcase, [thing({})], bags)).toBe(true);
    const more = [thing({}), thing({ packed: false })];
    expect(isDone(suitcase, more, bags)).toBe(false);
  });

  it("counts what lies in a small bag in it", () => {
    const socks = thing({ bag_id: "cube", packed: false });
    expect(isDone(suitcase, [thing({}), socks], bags)).toBe(false);
  });

  it("waits for what has no bag yet, ticked or not, but not for another's", () => {
    for (const packed of [true, false]) {
      const loose = thing({ bag_id: null, packed });
      expect(isDone(suitcase, [thing({}), loose], bags)).toBe(false);
    }
    const his = thing({ bag_id: null, packed: false, person_id: "ben" });
    expect(isDone(suitcase, [thing({}), his], bags)).toBe(true);
  });
});
