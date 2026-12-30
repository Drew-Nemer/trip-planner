import { describe, expect, it } from "vitest";
import { PACKING_CATEGORY_VALUES } from "./categories";
import { findKit, itemsFromKits, KITS, starterFromKit } from "./kits";

const weekend = { trip: { days: 3 } };

function kit(key: string) {
  const found = findKit(key);
  if (!found) throw new Error(`no kit called ${key}`);
  return found;
}

describe("the kits", () => {
  it("each have a key of their own, a label and something to start with", () => {
    expect(new Set(KITS.map((k) => k.key)).size).toBe(KITS.length);
    for (const k of KITS) {
      expect(k.label, k.key).not.toBe("");
      expect(
        k.rules.some((rule) => rule.level === 1),
        k.key,
      ).toBe(true);
    }
  });

  it("only use the packing list's own categories", () => {
    for (const k of KITS)
      for (const rule of k.rules)
        expect(PACKING_CATEGORY_VALUES, `${k.key}: ${rule.name}`).toContain(
          rule.category,
        );
  });

  it("never name the same thing twice in one kit", () => {
    for (const k of KITS) {
      const names = k.rules.map((rule) => rule.name.toLowerCase());
      expect(new Set(names).size, k.key).toBe(names.length);
    }
  });
});

describe("starterFromKit", () => {
  it("answers in the shape the packing page's starter sets use", () => {
    const set = starterFromKit(kit("cold"), weekend);
    expect(set.key).toBe("cold");
    expect(set.label).toBe("Cold weather");
    expect(set.items[0]).toEqual({ name: "Winter coat", category: "clothing" });
  });

  it("brings the musts and the usuals unless asked for more or less", () => {
    const rules = kit("basics").rules;
    const count = (level: number) =>
      rules.filter((rule) => rule.level <= level).length;
    expect(
      starterFromKit(kit("basics"), { ...weekend, level: 1 }).items,
    ).toHaveLength(count(1));
    expect(starterFromKit(kit("basics"), weekend).items).toHaveLength(count(2));
    expect(
      starterFromKit(kit("basics"), { ...weekend, level: 3 }).items,
    ).toHaveLength(rules.length);
  });

  it("works the amounts out from the trip length", () => {
    const amount = (name: string, days: number) =>
      starterFromKit(kit("basics"), { trip: { days } }).items.find(
        (item) => item.name === name,
      )?.quantity;
    expect(amount("Underwear", 3)).toBe(4);
    expect(amount("Underwear", 30)).toBe(10);
    expect(amount("T-shirts", 3)).toBe(3);
    expect(amount("Pants", 3)).toBe(2);
    expect(amount("Toothbrush", 3)).toBeUndefined();
  });

  it("packs for the days between washes when there is laundry", () => {
    const set = starterFromKit(kit("basics"), {
      trip: { days: 10, washEvery: 4 },
    });
    expect(set.items.find((item) => item.name === "Socks")?.quantity).toBe(5);
  });

  it("can leave out what one of is enough for the group", () => {
    const names = (shared: boolean) =>
      starterFromKit(kit("beach"), { ...weekend, shared }).items.map(
        (item) => item.name,
      );
    expect(names(true)).toContain("Sunscreen");
    expect(names(false)).not.toContain("Sunscreen");
    expect(names(false)).toContain("Sandals");
  });
});

describe("itemsFromKits", () => {
  it("names a thing once when two kits both bring it", () => {
    const items = itemsFromKits(["basics", "beach", "city"], weekend);
    const names = items.map((item) => item.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    expect(names.filter((name) => name === "sunglasses")).toHaveLength(1);
  });

  it("keeps the larger amount", () => {
    const items = itemsFromKits(["cold", "snow"], { ...weekend, level: 3 });
    expect(items.find((item) => item.name === "Hand warmers")?.quantity).toBe(
      4,
    );
  });

  it("skips a kit it does not know", () => {
    expect(itemsFromKits(["nope"], weekend)).toEqual([]);
  });

  it("gives a winter weekend a sensible start", () => {
    const names = itemsFromKits(["basics", "cold"], weekend).map(
      (item) => item.name,
    );
    for (const name of ["Winter coat", "Gloves", "Underwear", "Phone charger"])
      expect(names).toContain(name);
  });
});
