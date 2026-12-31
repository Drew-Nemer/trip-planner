import { describe, expect, it } from "vitest";
import type { Activity, PackingItem, Person } from "@/lib/database.types";
import { rowsFor, websiteOf } from "./copy";
import {
  countPicked,
  pickedAtFirst,
  placeFrom,
  sayPicked,
  whatCame,
} from "./what-came";

const thing = (id: string, name: string, more: Partial<PackingItem> = {}) =>
  ({
    id,
    name,
    category: "clothing",
    person_id: "mia",
    size: null,
    slot: null,
    look: null,
    quantity: 1,
    details: {},
    bag_id: null,
    bag: null,
    pocket: null,
    packed: true,
    packed_at: "2026-02-12T20:00:00Z",
    home: "packed",
    home_at: "2026-02-16T10:00:00Z",
    home_only: false,
    created_at: "2026-02-10T10:00:00Z",
    ...more,
  }) as PackingItem;

const plan = (id: string, title: string, more: Partial<Activity> = {}) =>
  ({
    id,
    title,
    category: "food",
    status: "booked",
    day: "2026-02-13",
    start_time: "19:00",
    end_time: null,
    end_day: null,
    location: "41 Main St",
    url: null,
    phone: "555 0100",
    confirmation: "XK42Q",
    cost: 84,
    notes: "Ask for the corner table",
    lat: 44.28,
    lon: -73.98,
    located_as: "41 Main St",
    entry: null,
    entry_ready: true,
    goers: null,
    on_shelf: false,
    goes_to: null,
    cancel_day: "2026-02-11",
    cancel_time: "18:00",
    ...more,
  }) as Activity;

const bag = (id: string, name: string, inside: string | null = null) => ({
  id,
  name,
  inside,
  space_id: "home",
  person_id: "mia",
  kind: inside ? "cube" : "suitcase",
  color: null,
  pockets: [],
  created_at: "2025-01-01T00:00:00Z",
});

const people = [
  { id: "mia", name: "Mia" },
  { id: "sam", name: "Sam" },
] as Person[];

const lodge = plan("lodge", "Spruce Lodge", {
  category: "lodging",
  end_day: "2026-02-16",
});
const old = {
  items: [
    thing("socks", "Wool socks", {
      quantity: 3,
      bag_id: "big",
      bag: "Big suitcase",
      pocket: "Lid",
    }),
    thing("boots", "Snow boots", { category: "shoes" }),
    thing("balm", "Lip balm", { category: "beauty", home: "used_up" }),
    thing("scarf", "Scarf", { packed: false, home: "left" }),
    thing("hat", "Beanie", { home: "left", bag_id: "cube", bag: "Cube" }),
    thing("mug", "Mug", { category: "other", home_only: true }),
  ],
  bags: [bag("big", "Big suitcase"), bag("cube", "Cube", "big")],
  plans: [
    plan("train", "Train to Lake Placid", { category: "travel" }),
    lodge,
    plan("noodles", "Noodle bar"),
    plan("noodles-again", "Noodle bar ", { day: "2026-02-14" }),
    plan("nap", "Nap", { category: "downtime", location: null }),
    plan("dinner", "Dinner at the lodge", { goes_to: "stay" }),
    plan("skates", "Ice skating", { category: "activity", status: "skipped" }),
  ],
  people,
};
const came = whatCame(old);

describe("what came on an old trip", () => {
  it("leaves out what was used up, stayed home or was left there, and says so", () => {
    expect(came.out.map(({ id, note }) => [id, note])).toEqual([
      ["hat", "Left behind"],
      ["scarf", "Stayed home"],
      ["balm", "Used up"],
    ]);
  });

  it("brings what was got there, and says where it came from", () => {
    const things = came.groups.flatMap((group) => group.things);
    expect(things.map(({ id, note }) => [id, note])).toEqual([
      ["socks", null],
      ["boots", null],
      ["mug", "Got there"],
    ]);
  });

  it("leaves out a gift, which has been given", () => {
    const gift = thing("candle", "Candle", { details: { for: "Ana" } });
    expect(whatCame({ ...old, items: [gift] }).out).toMatchObject([
      { id: "candle", note: "Gift for Ana" },
    ]);
  });

  it("goes back to places, each once, and never to the way there", () => {
    expect(came.places.map(({ id }) => id)).toEqual(["lodge", "noodles"]);
  });

  it("picks bags and things at first, and no places", () => {
    const picked = pickedAtFirst(came);
    expect(picked).toEqual(["big", "cube", "socks", "boots", "mug"]);
    expect(sayPicked(countPicked(came, picked))).toBe("3 things");
    expect(sayPicked(countPicked(came, [...picked, "lodge", "hat"]))).toBe(
      "4 things, 1 place",
    );
    expect(sayPicked(countPicked(came, ["big"]))).toBe("1 bag");
  });

  it("says whose things are, on a list of more than one person", () => {
    expect(came.groups[0].things[0].owner).toBeNull();
    const both = [thing("a", "Coat"), thing("b", "Belt", { person_id: "sam" })];
    const marked = whatCame({ ...old, items: both });
    expect(
      marked.groups[0].things.map(({ owner }) => owner?.letters).sort(),
    ).toEqual(["M", "S"]);
  });

  it("goes by the one place it went to, and by its name with several", () => {
    const stop = { place: "Lake Placid" };
    expect(placeFrom("Winter weekend", [stop])).toBe("Lake Placid");
    expect(placeFrom("Winter weekend", [])).toBe("Winter weekend");
    expect(placeFrom("Iberia", [stop, { place: "Porto" }])).toBe("Iberia");
  });
});

const trip = {
  id: "5b0c6f0e-0000-4000-8000-000000000001",
  space_id: "home",
  start_date: "2027-02-12",
  end_date: "2027-02-15",
};
const rows = (picked: string[], on = trip) => rowsFor(on, old, new Set(picked));

describe("what a new trip is given", () => {
  it("starts with nothing ticked", () => {
    const { things } = rows(["socks", "hat"]);
    expect(things.map(({ name }) => name)).toEqual(["Wool socks", "Beanie"]);
    for (const row of things) {
      expect(row).not.toHaveProperty("packed");
      expect(row).not.toHaveProperty("packed_at");
      expect(row).not.toHaveProperty("home");
      expect(row).not.toHaveProperty("home_only");
    }
  });

  it("keeps a thing in its bag only if that bag comes along", () => {
    expect(rows(["socks", "big"]).things[0]).toMatchObject({
      quantity: 3,
      bag_id: "big",
      bag: "Big suitcase",
      pocket: "Lid",
    });
    expect(rows(["socks"]).things[0]).toMatchObject({
      bag_id: null,
      bag: null,
      pocket: null,
    });
  });

  it("keeps a cube in its suitcase only if both come along", () => {
    const inside = (picked: string[]) =>
      rows(picked).bags.map((row) => [row.bag_id, row.inside]);
    expect(inside(["big", "cube"])).toEqual([
      ["big", null],
      ["cube", "big"],
    ]);
    expect(inside(["cube"])).toEqual([["cube", null]]);
  });

  it("has the hotel for the whole trip, not booked, and other places as ideas", () => {
    const { plans } = rows(["lodge", "noodles"]);
    expect(plans).toMatchObject([
      {
        title: "Spruce Lodge",
        status: "planned",
        on_shelf: false,
        day: "2027-02-12",
        end_day: "2027-02-15",
      },
      { title: "Noodle bar", status: "idea", on_shelf: true, end_day: null },
    ]);
  });

  it("has one hotel, and on a day trip none", () => {
    const inn = plan("inn", "Lake Inn", { category: "lodging" });
    const both = rowsFor(
      trip,
      { ...old, plans: [lodge, inn] },
      new Set(["lodge", "inn"]),
    );
    expect(both.plans.map(({ status }) => status)).toEqual(["planned", "idea"]);
    const { plans } = rows(["lodge"], { ...trip, end_date: trip.start_date });
    expect(plans).toMatchObject([{ status: "idea", end_day: null }]);
  });

  it("never brings what was about the old booking", () => {
    const saved = JSON.stringify(rows(["lodge", "noodles", "socks"]));
    for (const old of ["XK42Q", "2026-", "84", "corner table", "19:00"]) {
      expect(saved).not.toContain(old);
    }
  });

  it("takes only places that can be picked, whatever is sent", () => {
    expect(rows(["train", "dinner", "skates"]).plans).toEqual([]);
  });

  it("gives the same rows when the same is sent twice", () => {
    const ids = () => rows(["lodge", "socks"]).things.map(({ id }) => id);
    expect(ids()).toEqual(ids());
    const other = rows(["socks"], { ...trip, id: "another" }).things[0].id;
    expect(ids()).not.toContain(other);
  });
});

describe("websiteOf", () => {
  it("keeps a place's own site, and no page of a booking", () => {
    expect(websiteOf("https://sprucelodge.example/")).toBe(
      "https://sprucelodge.example/",
    );
    expect(websiteOf("https://eat.example/noodle-bar")).toBe(
      "https://eat.example/noodle-bar",
    );
    expect(websiteOf("https://stay.example/reservations/XK42Q")).toBeNull();
    expect(websiteOf("https://stay.example/r?pin=4821")).toBeNull();
    expect(websiteOf("https://stay.example/s/48213377")).toBeNull();
    expect(websiteOf("sprucelodge")).toBeNull();
    expect(websiteOf(null)).toBeNull();
  });
});
