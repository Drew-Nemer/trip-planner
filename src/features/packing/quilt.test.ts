import { describe, expect, it } from "vitest";
import type { PackingItem, Person } from "@/lib/database.types";
import { layOnQuilt } from "./group";

const AVA = { id: "ava", name: "Ava" } as Person;
const BEN = { id: "ben", name: "Ben" } as Person;

const thing = (
  name: string,
  person_id: string | null,
  category: PackingItem["category"] = "clothing",
) => ({ id: name, name, person_id, category }) as PackingItem;

const THINGS = [
  thing("Snacks", null, "other"),
  thing("Razor", "ava", "toiletries"),
  thing("Sweaters", "ben"),
  thing("Winter coat", "ava"),
  thing("Wallet", "ava", "documents"),
];

const lay = (
  things: PackingItem[],
  { me = null as string | null, fresh = [] as string[] } = {},
) =>
  layOnQuilt(things, {
    people: [AVA, BEN],
    me,
    isNew: ({ id }) => fresh.includes(id),
  }).map(({ label, items }) => [label, ...items.map(({ name }) => name)]);

describe("layOnQuilt", () => {
  it("lays her own things first, then the shared ones, then the others'", () => {
    expect(lay(THINGS, { me: "ben" })).toEqual([
      ["Ben", "Sweaters"],
      ["Shared", "Snacks"],
      ["Ava", "Wallet", "Winter coat", "Razor"],
    ]);
  });

  it("says no names when all of it is one person's", () => {
    const hers = THINGS.filter(({ person_id }) => person_id === "ava");
    expect(lay(hers, { me: "ava" })).toEqual([
      [null, "Wallet", "Winter coat", "Razor"],
    ]);
  });

  it("puts what was just added on top, the newest first", () => {
    expect(lay(THINGS, { me: "ava", fresh: ["Razor", "Sweaters"] })[0]).toEqual(
      ["Just added", "Sweaters", "Razor"],
    );
  });

  it("puts a whole list added at once in order instead", () => {
    const many = Array.from({ length: 9 }, (_, at) =>
      thing(`Shirt ${9 - at}`, "ava"),
    );
    const [first] = lay([...many, thing("Snacks", null, "other")], {
      me: "ava",
      fresh: many.map(({ id }) => id),
    });
    expect(first.slice(0, 3)).toEqual(["Ava", "Shirt 1", "Shirt 2"]);
  });

  it("leaves nothing out", () => {
    const laid = layOnQuilt(THINGS, {
      people: [AVA],
      me: "ava",
      isNew: () => false,
    }).flatMap(({ items }) => items);
    expect(laid).toHaveLength(THINGS.length);
  });
});
