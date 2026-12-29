import { describe, expect, it } from "vitest";
import { filterByShow, progress, whatIsLeft } from "./group";
import {
  droppedOf,
  forLeg,
  gotOnTrip,
  isTimeToPackHome,
  legOf,
  mayBeAtHome,
  notComing,
  tickFor,
} from "./leg";

type Item = Parameters<typeof progress>[0][number];

const thing = (name: string, rest: Partial<Item> = {}): Item =>
  ({
    id: name,
    name,
    category: "clothing",
    bag_id: null,
    packed: false,
    packed_at: null,
    home: null,
    home_at: null,
    created_at: "2026-12-28T12:00:00Z",
    ...rest,
  }) as Item;

/** What the database does with a save. */
const save = (items: Item[], names: string[], change: Partial<Item>) =>
  items.map((item) =>
    names.includes(item.name) ? { ...item, ...change } : item,
  );

const TEN = Array.from({ length: 10 }, (_, at) => `Thing ${at + 1}`);

describe("packing for the way out and the way home", () => {
  it("is on the way out until packing to go home is started", () => {
    expect(legOf({ repacking_since: null })).toBe("out");
    expect(legOf({ repacking_since: "2027-01-03T20:00:00Z" })).toBe("home");
  });

  it("keeps all ten ticks from the way out when three are ticked for home", () => {
    const packed = save(
      TEN.map((name) => thing(name)),
      TEN,
      tickFor("out", true),
    );
    expect(progress(forLeg(packed, "out")).done).toBe(true);
    expect(progress(forLeg(packed, "home"))).toMatchObject({
      packed: 0,
      total: 10,
    });

    const repacked = save(packed, TEN.slice(0, 3), tickFor("home", true));
    expect(progress(forLeg(repacked, "home")).packed).toBe(3);
    expect(progress(forLeg(repacked, "out")).packed).toBe(10);
    // Carrying on later finds the three as they were left.
    expect(progress(forLeg(repacked, "home")).packed).toBe(3);
  });

  it("unticks only the way it is asked about", () => {
    const both = save([thing("Coat")], ["Coat"], {
      ...tickFor("out", true),
      ...tickFor("home", true),
    });
    const [out] = save(both, ["Coat"], tickFor("home", false));
    expect(out).toMatchObject({ packed: true, home: null });
    const [home] = save(both, ["Coat"], tickFor("out", false));
    expect(home).toMatchObject({ packed: false, home: "packed" });
  });

  it("says when a thing was unticked, so an older tick can't come after", () => {
    const at = "2027-01-01T12:00:00.000Z";
    expect(tickFor("out", false, at)).toEqual({ packed: false, packed_at: at });
    expect(tickFor("home", false, at)).toEqual({ home: null, home_at: at });
  });

  it("filters and sums up by the way being packed for", () => {
    const items = [
      thing("Coat", { packed: true, home: "packed" }),
      thing("Boots", { packed: true }),
    ];
    const home = forLeg(items, "home");
    expect(filterByShow(home, "left").map((item) => item.name)).toEqual([
      "Boots",
    ]);
    expect(whatIsLeft(home)).toBe("Boots");
    expect(whatIsLeft(forLeg(items, "out"))).toBeNull();
  });

  it("counts what is worn on the way home as dealt with", () => {
    const [coat] = forLeg([thing("Coat", { home: "worn" })], "home");
    expect(coat.packed).toBe(true);
  });
});

describe("things that are not coming", () => {
  const names = (items: Item[]) => items.map(({ name }) => name);
  const soap = thing("Soap", { packed: true, home: "used_up" });
  const book = thing("Book", { packed: true, home: "left" });
  const dryer = thing("Hair dryer", { home: "left" });
  const coat = thing("Coat", { packed: true });
  const all = [soap, book, dryer, coat];

  it("leaves what stays home off the list for the way there", () => {
    const out = forLeg(all, "out");
    expect(names(out)).toEqual(["Soap", "Book", "Coat"]);
    expect(progress(out).done).toBe(true);
    expect(names(notComing(all, "out"))).toEqual(["Hair dryer"]);
  });

  it("asks for nothing on the way back that is used up or left behind", () => {
    const home = forLeg(all, "home");
    expect(names(home)).toEqual(["Coat"]);
    expect(progress(home)).toMatchObject({ packed: 0, total: 1 });
    const gone = notComing(all, "home");
    expect(names(gone)).toEqual(["Soap", "Book", "Hair dryer"]);
    expect(gone.some(({ packed }) => packed)).toBe(false);
  });

  it("knows what each was, for Undo of bringing it back", () => {
    expect(droppedOf(all)).toEqual([
      { id: "Soap", home: "used_up" },
      { id: "Book", home: "left" },
      { id: "Hair dryer", home: "left" },
    ]);
  });
});

describe("things got on the trip", () => {
  const mug = thing("Mug", gotOnTrip());
  const coat = thing("Coat", { packed: true });

  it("puts them only on the list for going home, still to pack", () => {
    expect(forLeg([coat, mug], "out")).toEqual([coat]);
    const home = forLeg([coat, mug], "home");
    expect(progress(home)).toMatchObject({ packed: 0, total: 2 });
    expect(whatIsLeft(home)).toContain("Mug");
  });

  it("never takes them for something left at home", () => {
    expect(mayBeAtHome(mug, { repacking_since: "2027-01-03T20:00:00Z" })).toBe(
      false,
    );
  });

  it("never makes a look unpacked, since it was not left at home", () => {
    expect(mug.packed).toBe(true);
  });
});

describe("mayBeAtHome", () => {
  const repacking = { repacking_since: "2027-01-03T20:00:00Z" };

  it("marks what was listed before leaving and never ticked", () => {
    expect(mayBeAtHome(thing("Hair dryer"), repacking)).toBe(true);
    expect(mayBeAtHome(thing("Coat", { packed: true }), repacking)).toBe(false);
  });

  it("leaves out what was added while packing to go home", () => {
    const mug = thing("Mug", { created_at: "2027-01-03T21:00:00+00:00" });
    expect(mayBeAtHome(mug, repacking)).toBe(false);
  });

  it("marks nothing on the way out", () => {
    expect(mayBeAtHome(thing("Mug"), { repacking_since: null })).toBe(false);
  });
});

describe("isTimeToPackHome", () => {
  const weekend = { starts: "2027-01-01", ends: "2027-01-03" };

  it("is from the day before the last one, until the trip is over", () => {
    const days = ["2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"];
    expect(days.map((day) => isTimeToPackHome(weekend, day))).toEqual([
      false,
      false,
      true,
      true,
    ]);
    expect(isTimeToPackHome(weekend, "2027-01-04")).toBe(false);
  });

  it("is never the first day, when things for the way there may wait", () => {
    const night = { starts: "2027-01-01", ends: "2027-01-02" };
    expect(isTimeToPackHome(night, "2027-01-01")).toBe(false);
    expect(isTimeToPackHome(night, "2027-01-02")).toBe(true);
  });
});
