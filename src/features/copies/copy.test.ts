import { describe, expect, it } from "vitest";
import {
  deletedTrips,
  idsIn,
  type KeptCopy,
  keptUntil,
  rowsOfTrip,
  type Tables,
  withNewIds,
} from "./copy";

const id = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const [vermont, lisbon, maya, sam, bag, coat, dinner, look, cat, food] =
  Array.from({ length: 10 }, (_, n) => id(n + 1));

const kept: Tables = {
  trips: [
    { id: vermont, name: "Vermont" },
    { id: lisbon, name: "Lisbon" },
  ],
  people: [
    { id: maya, name: "Maya" },
    { id: sam, name: "Sam" },
  ],
  bags: [{ id: bag, name: "Green carry-on", person_id: sam }],
  pets: [{ id: cat, name: "Miso" }],
  pet_items: [{ id: food, pet_id: cat, name: "Wet food" }],
  activities: [
    { id: dinner, trip_id: vermont, title: "Dinner" },
    { id: id(20), trip_id: lisbon, title: "Tram" },
  ],
  packing_items: [
    { id: coat, trip_id: vermont, person_id: maya, bag_id: bag, name: "Coat" },
  ],
  outfits: [{ id: look, trip_id: vermont, person_id: maya, name: "Dinner" }],
  outfit_items: [{ outfit_id: look, packing_item_id: coat }],
  outfit_activities: [{ outfit_id: look, activity_id: dinner }],
  trip_bags: [{ trip_id: vermont, bag_id: bag }],
  trip_pets: [{ trip_id: vermont, pet_id: cat }],
  trip_pet_checks: [{ trip_id: vermont, pet_item_id: food }],
  quiet_checks: [{ trip_id: vermont, key: `clash:2027-01-01:${dinner}` }],
};
const household = [lisbon, maya, sam, bag, cat, food, id(20)];

describe("one trip out of a copy", () => {
  it("takes everything in the trip and nothing of another", () => {
    const rows = rowsOfTrip(kept, vermont, new Set(household));
    expect(Object.keys(rows ?? {}).sort()).toEqual([
      "activities",
      "outfit_activities",
      "outfit_items",
      "outfits",
      "packing_items",
      "quiet_checks",
      "trip_bags",
      "trip_pet_checks",
      "trip_pets",
      "trips",
    ]);
    expect(JSON.stringify(rows)).not.toContain(lisbon);
  });

  it("brings along what it needs that was deleted since", () => {
    // The bag is gone, and so is the person it belonged to, and the cat.
    const rows = rowsOfTrip(kept, vermont, new Set([lisbon, maya]));
    expect(rows?.bags).toEqual(kept.bags);
    expect(rows?.people).toEqual([{ id: sam, name: "Sam" }]);
    expect(rows?.pet_items).toEqual(kept.pet_items);
  });

  it("lets go of what is nowhere any more", () => {
    const without = { ...kept, bags: [], pets: [], pet_items: [] };
    const rows = rowsOfTrip(without, vermont, new Set([lisbon, maya, sam]));
    expect(rows?.packing_items).toEqual([
      { ...kept.packing_items[0], bag_id: null },
    ]);
    expect(rows?.trip_bags).toEqual([]);
    expect(rows?.trip_pets).toEqual([]);
    expect(rows?.trip_pet_checks).toEqual([]);
  });

  it("does not bring back a line of a pet's list that was deleted", () => {
    const there = new Set(household.filter((one) => one !== food));
    const rows = rowsOfTrip(kept, vermont, there);
    expect(rows?.trip_pet_checks).toEqual([]);
    expect(rows?.pet_items).toBeUndefined();
  });

  it("knows when the copy doesn't have it", () => {
    expect(rowsOfTrip(kept, id(99), new Set())).toBeNull();
  });
});

it("gives new ids to the rows, wherever they are mentioned", () => {
  const rows = rowsOfTrip(kept, vermont, new Set(household)) as Tables;
  let count = 500;
  const renamed = withNewIds(rows, () => id(count++));
  const text = JSON.stringify(renamed);
  for (const old of [vermont, coat, dinner, look]) {
    expect(text).not.toContain(old);
  }
  // Maya is still there, so the coat stays hers.
  expect(renamed.packing_items[0].person_id).toBe(maya);
  expect(renamed.outfit_items[0]).toEqual({
    outfit_id: renamed.outfits[0].id,
    packing_item_id: renamed.packing_items[0].id,
  });
  expect(renamed.quiet_checks[0].key).toContain(renamed.activities[0].id);
});

it("lists the ids in use", () => {
  expect(idsIn(kept).has(food)).toBe(true);
  expect(idsIn(kept).size).toBe(11);
});

describe("deleted trips", () => {
  const trip = (tripId: string, name: string) => ({
    id: tripId,
    name,
    start_date: "2027-01-01",
    end_date: "2027-01-03",
  });
  const copies: KeptCopy[] = [
    {
      id: "old",
      taken_at: "2026-12-27T10:00:00Z",
      trips: [trip(vermont, "V")],
    },
    {
      id: "new",
      taken_at: "2026-12-28T10:00:00Z",
      trips: [trip(vermont, "Vermont"), trip(lisbon, "Lisbon")],
    },
  ];

  it("are the ones only a copy still has, as last kept", () => {
    const deleted = deletedTrips(copies, [{ id: lisbon }]);
    expect(deleted.map((one) => [one.name, one.copy.id])).toEqual([
      ["Vermont", "new"],
    ]);
  });

  it("wait for 30 days", () => {
    expect(keptUntil("2026-12-28T10:00:00Z").toISOString()).toBe(
      "2027-01-27T10:00:00.000Z",
    );
  });
});
