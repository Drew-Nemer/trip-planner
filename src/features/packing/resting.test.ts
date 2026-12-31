import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import { asItLay, NONE, withResting } from "./resting";

const thing = (id: string, more: Partial<PackingItem> = {}) =>
  ({
    id,
    name: id,
    packed: false,
    bag_id: null,
    bag: null,
    pocket: null,
    ...more,
  }) as PackingItem;

/** What a list that hides packed things shows, tapped place by place. */
function tapQuickly(names: string[], places: number[], rests: boolean) {
  let items = names.map((name) => thing(name));
  let resting = NONE;
  for (const place of places) {
    const shown = items.filter((item) => !asItLay(item, resting).packed);
    const { id } = shown[place];
    const those = items.filter((item) => item.id === id);
    if (rests) resting = withResting(resting, those);
    items = items.map((item) =>
      item.id === id ? { ...item, packed: true, bag_id: "case" } : item,
    );
  }
  const packed = items.filter((item) => item.packed).map(({ id }) => id);
  return { packed, items, resting };
}

describe("a ticked thing keeps its place for a moment", () => {
  const names = ["Wallet", "Medication", "Bras", "Camisole", "Socks", "Tee"];

  it("packs the four that four quick taps are on", () => {
    expect(tapQuickly(names, [0, 1, 2, 3], true).packed).toEqual([
      "Wallet",
      "Medication",
      "Bras",
      "Camisole",
    ]);
  });

  it("would pack others if each left at once", () => {
    expect(tapQuickly([...names, "Hat"], [0, 1, 2, 3], false).packed).toEqual([
      "Wallet",
      "Bras",
      "Socks",
      "Hat",
    ]);
  });

  it("puts everything where it belongs once she stops", () => {
    const { items } = tapQuickly(names, [0, 1], true);
    const left = items.filter((item) => !asItLay(item, NONE).packed);
    expect(left.map(({ id }) => id)).toEqual(names.slice(2));
  });

  it("remembers the first place, not the one after an Undo", () => {
    const was = thing("Tee", { bag_id: "purse", bag: "Purse" });
    const first = withResting(NONE, [was]);
    const later = withResting(first, [
      { ...was, packed: true, bag_id: "case", bag: "Suitcase" },
    ]);
    const now = { ...was, name: "Red tee", packed: true, bag_id: "case" };
    expect(asItLay(now, later)).toMatchObject({
      name: "Red tee",
      packed: false,
      bag_id: "purse",
      bag: "Purse",
    });
  });

  it("leaves everything else alone", () => {
    const other = thing("Hat");
    expect(asItLay(other, withResting(NONE, [thing("Tee")]))).toBe(other);
  });
});
