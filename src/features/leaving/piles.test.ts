import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import { pilesOf } from "./piles";

const things = (...names: string[]) =>
  names.map((name) => ({
    item: {
      id: name,
      name,
      category: /charger|cable/i.test(name)
        ? "electronics"
        : /pills/.test(name)
          ? "health"
          : /lipstick|mascara|foundation/i.test(name)
            ? "beauty"
            : "toiletries",
      details: {},
      home_only: false,
    } as unknown as PackingItem,
    answer: "out" as const,
    last: true,
  }));
const short = (list: Parameters<typeof pilesOf>[0]) =>
  pilesOf(list, new Map()).map(({ name, things: { length } }) =>
    length > 1 ? `${name} ${length}` : name,
  );

describe("the shelf", () => {
  it("lays out a few things one by one", () => {
    expect(short(things("Red lipstick", "Mascara", "Phone charger"))).toEqual([
      "Red lipstick",
      "Mascara",
      "Phone charger",
    ]);
  });
  it("puts what shares a pouch on one tile when there is a lot", () => {
    expect(
      short(
        things(
          "Phone charger",
          "Watch charger",
          "Red lipstick",
          "Allergy pills",
          "Mascara",
          "Toothbrush",
          "Foundation",
          "Sleeping pills",
        ),
      ),
    ).toEqual([
      "Phone charger",
      "Watch charger",
      "Makeup 3",
      "Allergy pills",
      "Toothbrush",
      "Sleeping pills",
    ]);
  });
});
