import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import { layOnBed, ON_THE_BED } from "./group";
import { HEADING_KEYS, type HeadingKey } from "./headings";

const thing = (
  name: string,
  person_id: string | null = "ava",
  category: PackingItem["category"] = "clothing",
) => ({ id: name, name, person_id, category }) as PackingItem;

const THINGS = [
  thing("Snacks", null, "other"),
  thing("Razor", "ava", "toiletries"),
  thing("Sweaters", "ben"),
  thing("Winter coat"),
  thing("Wallet", "ava", "documents"),
  thing("Snow boots", "ava", "shoes"),
];

const lay = (
  things: PackingItem[],
  {
    me = "ava" as string | null,
    fresh = [] as string[],
    open = null as HeadingKey | null,
  } = {},
) => {
  const laid = layOnBed(things, {
    me,
    isNew: ({ id }) => fresh.includes(id),
    open,
  });
  return {
    names: laid.groups.map(({ label, items }) => `${label} ${items.length}`),
    piles: laid.piles.map(({ label, items }) => [
      label,
      ...items.map(({ name }) => name),
    ]),
  };
};

describe("layOnBed", () => {
  it("puts things under plain headings, what is worn first", () => {
    expect(lay(THINGS)).toEqual({
      names: [
        "Clothing 2",
        "Shoes 1",
        "Toiletries 1",
        "Documents and money 1",
        "Other 1",
      ],
      piles: [
        ["Clothing", "Winter coat", "Sweaters"],
        ["Shoes", "Snow boots"],
        ["Toiletries", "Razor"],
        ["Documents and money", "Wallet"],
        ["Other", "Snacks"],
      ],
    });
  });

  it("starts each group with the things of whoever uses the phone", () => {
    const shirts = [
      thing("Blue shirt", "ava"),
      thing("Green shirt", null),
      thing("Red shirt", "ben"),
    ];
    const [clothes] = lay([...shirts, ...THINGS.slice(3)], { me: "ben" }).piles;
    expect(clothes.slice(0, 3)).toEqual([
      "Clothing",
      "Red shirt",
      "Green shirt",
    ]);
  });

  it("puts what was just added on top, the newest first, and counts it in its group", () => {
    const { names, piles } = lay(THINGS, { fresh: ["Razor", "Winter coat"] });
    expect(piles[0]).toEqual(["Just added", "Winter coat", "Razor"]);
    expect(piles[1]).toEqual(["Clothing", "Sweaters"]);
    expect(names[0]).toBe("Clothing 2");
    expect(names).toContain("Toiletries 1");
  });

  it("puts a whole list added at once in order instead", () => {
    const many = Array.from({ length: 9 }, (_, at) => thing(`Shirt ${9 - at}`));
    const { piles } = lay([...many, thing("Snacks", null, "other")], {
      fresh: many.map(({ id }) => id),
    });
    expect(piles[0].slice(0, 3)).toEqual(["Clothing", "Shirt 1", "Shirt 2"]);
  });

  it("needs no groups for the last five things", () => {
    expect(lay(THINGS.slice(1))).toEqual({
      names: [],
      piles: [
        [null, "Wallet", "Winter coat", "Snow boots", "Razor", "Sweaters"],
      ],
    });
    expect(lay([])).toEqual({ names: [], piles: [] });
  });

  it("needs no groups when all of it is of one kind", () => {
    const shirts = Array.from({ length: 7 }, (_, at) => thing(`Shirt ${at}`));
    expect(lay(shirts).names).toEqual([]);
    expect(lay(shirts).piles).toHaveLength(1);
  });

  it("keeps the group that is open once the last of it is packed", () => {
    const { names, piles } = lay(
      [...THINGS.slice(0, 5), thing("Belt", "ava", "accessories")],
      { open: "shoes" },
    );
    expect(names.slice(0, 3)).toEqual([
      "Clothing 2",
      "Shoes 0",
      "Accessories 1",
    ]);
    expect(piles.map(([label]) => label)).not.toContain("Shoes");
  });

  it("leaves nothing out and shows nothing twice", () => {
    for (const fresh of [[], ["Razor"], THINGS.map(({ id }) => id)]) {
      const shown = layOnBed(THINGS, {
        me: null,
        isNew: ({ id }) => fresh.includes(id),
      }).piles.flatMap(({ items }) => items.map(({ id }) => id));
      expect(shown.toSorted()).toEqual(THINGS.map(({ id }) => id).toSorted());
    }
  });

  it("has a place on the bed for every heading", () => {
    expect(ON_THE_BED.toSorted()).toEqual(HEADING_KEYS.toSorted());
  });
});
