import { describe, expect, it } from "vitest";
import type { OutfitRow } from "@/lib/database.types";
import { nameBesidePlan, nameOutfits } from "./name";

const row = (over: Partial<OutfitRow> & { id: string }) =>
  ({
    name: null,
    person_id: "ava",
    day: null,
    time_of_day: null,
    choice_count: 1,
    chosen_choice: null,
    ...over,
  }) as OutfitRow;

const plan = (id: string, title: string, start_time: string | null) => ({
  id,
  title,
  day: "2027-01-02",
  start_time,
  place_at: null as number | null,
  created_at: "2026-12-01T00:00:00Z",
});
const plans = [plan("dinner", "Dinner", "19:30"), plan("ski", "Ski", "09:30")];
const piece = (id: string, name: string) => ({
  id,
  name,
  category: "clothing" as const,
  slot: null,
});
const pieces = [
  piece("boots", "Snow boots"),
  piece("jeans", "Blue jeans"),
  piece("top", "Black turtleneck"),
  piece("dress", "Red dress"),
];
const wears = (outfit_id: string, ...ids: string[]) =>
  ids.map((packing_item_id) => ({ outfit_id, packing_item_id, choices: null }));
const names = (...args: Parameters<typeof nameOutfits>) =>
  nameOutfits(...args).map((outfit) => outfit.name);

describe("what an outfit is called", () => {
  it("keeps the name someone typed", () => {
    const links = {
      items: [],
      activities: [{ outfit_id: "a", activity_id: "ski" }],
    };
    expect(
      names([row({ id: "a", name: "Big night" })], links, plans, []),
    ).toEqual(["Big night"]);
  });

  it("goes by its first plan, then its main pieces, then its day", () => {
    const rows = [
      row({ id: "a" }),
      row({ id: "b" }),
      row({ id: "c", day: "2027-01-02", time_of_day: "evening" }),
      row({ id: "d" }),
    ];
    const links = {
      items: wears("b", "boots", "jeans", "top"),
      activities: [
        { outfit_id: "a", activity_id: "dinner" },
        { outfit_id: "a", activity_id: "ski" },
      ],
    };
    expect(names(rows, links, plans, pieces)).toEqual([
      "Ski",
      "Black turtleneck, Blue jeans",
      "Sat, Jan 2 · Evening",
      "New outfit",
    ]);
  });

  it("goes by the plan put first, also when that one has no time", () => {
    const links = {
      items: [],
      activities: ["dinner", "swim", "nap"].map((activity_id) => ({
        outfit_id: "a",
        activity_id,
      })),
    };
    const swim = { ...plan("swim", "Swim", null), place_at: 500 };
    const nap = plan("nap", "Nap", null);
    const [dinner] = plans;
    const called = (some: typeof plans) =>
      names([row({ id: "a" })], links, some, []);
    expect(called([nap, dinner, swim])).toEqual(["Swim"]);
    // One that was never put anywhere comes last.
    expect(called([nap, dinner])).toEqual(["Dinner"]);
  });

  it("numbers two that one person could not tell apart", () => {
    const rows = [
      row({ id: "a" }),
      row({ id: "b" }),
      row({ id: "c", person_id: "ben" }),
    ];
    const links = {
      items: [],
      activities: rows.map(({ id }) => ({
        outfit_id: id,
        activity_id: "dinner",
      })),
    };
    expect(names(rows, links, plans, [])).toEqual([
      "Dinner",
      "Dinner 2",
      "Dinner",
    ]);
  });

  it("names the pieces of the choice that counts, not of all of them", () => {
    const outfit = row({ id: "a", choice_count: 2, chosen_choice: 2 });
    const links = {
      items: [
        { outfit_id: "a", packing_item_id: "dress", choices: [1] },
        { outfit_id: "a", packing_item_id: "top", choices: [2] },
      ],
      activities: [],
    };
    expect(names([outfit], links, [], pieces)).toEqual(["Black turtleneck"]);
  });

  it("says its pieces beside the plan that already names it", () => {
    expect(nameBesidePlan({ own_name: null, look: "Red dress" })).toBe(
      "Red dress",
    );
    expect(nameBesidePlan({ own_name: "Big night", look: null })).toBe(
      "Big night",
    );
    expect(nameBesidePlan({ own_name: null, look: null })).toBe("Outfit");
  });
});
