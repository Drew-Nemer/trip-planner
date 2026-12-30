import { describe, expect, it } from "vitest";
import type { PackingItem } from "@/lib/database.types";
import {
  besidesLooks,
  dressedIn,
  everyPiecePacked,
  inTripOrder,
  looksInBag,
  looksWearing,
} from "./looks";

const thing = (id: string, bag_id: string | null, packed: boolean) => ({
  id,
  bag_id,
  packed,
});
const items = [
  thing("coat", "roller", true),
  thing("jeans", "roller", true),
  thing("dress", "roller", true),
  thing("necklace", "purse", false),
  thing("beanie", null, false),
];
const wears = (outfit_id: string, ...ids: string[]) =>
  ids.map((packing_item_id) => ({ outfit_id, packing_item_id }));
const links = {
  outfits: [
    { id: "drive", name: "Drive up" },
    { id: "dinner", name: "Dinner" },
    { id: "ski", name: "Ski" },
    { id: "empty", name: "Sunday" },
  ],
  items: [
    ...wears("drive", "coat", "jeans"),
    ...wears("dinner", "coat", "dress", "necklace"),
    ...wears("ski", "beanie", "gone"),
  ],
};
const found = (bagId: string | null) =>
  looksInBag(new Set([bagId]), items, links).map((look) => [
    look.name,
    look.here,
    look.missing,
  ]);

describe("looksInBag", () => {
  it("lists the looks a bag holds, in the order they are worn", () => {
    expect(found("roller")).toEqual([
      ["Drive up", ["coat", "jeans"], []],
      ["Dinner", ["coat", "dress"], ["necklace"]],
    ]);
  });

  it("says what is missing even when it goes in another bag", () => {
    expect(found("purse")).toEqual([["Dinner", ["necklace"], ["necklace"]]]);
  });

  it("covers the things in no bag yet, and skips a piece that was deleted", () => {
    expect(found(null)).toEqual([["Ski", ["beanie"], ["beanie"]]]);
  });

  it("has nothing to say about an empty bag", () => {
    expect(found("tote")).toEqual([]);
  });
});

describe("a look with choices", () => {
  const links = {
    outfits: [{ id: "dinner", name: "Dinner" }],
    items: [
      { packing_item_id: "dress", choices: null },
      { packing_item_id: "coat", choices: [1, 2] },
      { packing_item_id: "cape", choices: [3] },
    ].map((link) => ({ outfit_id: "dinner", ...link })),
  };
  const list = ["cape", "coat", "dress", "socks"].map(
    (id) => ({ id }) as PackingItem,
  );
  const worn = (chosen_choice: number | null) =>
    dressedIn(
      { id: "dinner", choice_count: 3, chosen_choice },
      list,
      links,
    ).map(({ id }) => id);

  it("says which choice a thing is for, and nothing when all wear it", () => {
    const names = (id: string) =>
      looksWearing(id, links).map(({ name }) => name);
    expect(names("dress")).toEqual(["Dinner"]);
    expect(names("coat")).toEqual(["Dinner A and B"]);
    expect(names("cape")).toEqual(["Dinner C"]);
    expect(names("socks")).toEqual([]);
  });

  it("dresses the figure in one choice: the one picked, else A", () => {
    expect(worn(null)).toEqual(["dress", "coat"]);
    expect(worn(3)).toEqual(["dress", "cape"]);
  });

  it("still packs for every choice", () => {
    const [dinner] = looksInBag(
      new Set(["roller"]),
      [
        thing("dress", "roller", true),
        thing("coat", "roller", true),
        thing("cape", null, false),
      ],
      links,
    );
    expect(dinner.missing).toEqual(["cape"]);
  });
});

describe("everyPiecePacked", () => {
  it("wants every piece in, whichever bag it is in", () => {
    expect(everyPiecePacked("drive", items, links)).toBe(true);
    expect(everyPiecePacked("dinner", items, links)).toBe(false);
  });

  it("does not call a look without pieces packed", () => {
    expect(everyPiecePacked("empty", items, links)).toBe(false);
  });
});

describe("besidesLooks", () => {
  it("leaves out what a look wears, so clothes alone are no packing list", () => {
    const clothes = items.map(({ id }) => ({ id }));
    expect(besidesLooks(clothes, links)).toEqual([]);
    expect(besidesLooks([...clothes, { id: "charger" }], links)).toEqual([
      { id: "charger" },
    ]);
  });

  it("counts everything while no look has a piece yet", () => {
    expect(besidesLooks(items, { items: [] })).toHaveLength(items.length);
  });
});

describe("inTripOrder", () => {
  const look = (id: string, day: string | null = null) => ({
    id,
    day,
    day_place: null,
    time_of_day: null,
  });
  const plan = (id: string, day: string, start_time: string | null) => ({
    id,
    day,
    start_time,
    status: "planned" as const,
  });
  const plans = [
    plan("ski", "2027-01-03", "09:00"),
    plan("dinner", "2027-01-02", "19:00"),
    plan("drive", "2027-01-02", "08:00"),
  ];
  const wear = (outfit_id: string, activity_id: string) => ({
    outfit_id,
    activity_id,
  });
  const read = (days: number) =>
    inTripOrder(
      [
        look("someday"),
        look("a"),
        look("b"),
        look("c"),
        look("d", "2027-01-04"),
      ],
      [wear("a", "ski"), wear("b", "dinner"), wear("c", "drive")],
      plans,
      days,
    );

  it("goes by when a look is first worn, with undecided ones last", () => {
    expect(read(4).outfits.map(({ id }) => id)).toEqual([
      "c",
      "b",
      "a",
      "d",
      "someday",
    ]);
  });

  it("names the date too on a trip with two Saturdays", () => {
    expect(read(4).days).toEqual({ a: "Sun", b: "Sat", c: "Sat", d: "Mon" });
    expect(read(9).days.b).toBe("Sat 2");
  });
});
