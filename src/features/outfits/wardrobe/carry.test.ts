import { describe, expect, it } from "vitest";
import type { Activity, Person } from "@/lib/database.types";
import type { OutfitView } from "../queries";
import {
  type Carry,
  carryDays,
  carryParts,
  movedWords,
  ontoPlan,
  placeAmong,
} from "./carry";
import { partShelves } from "./one-day";
import { shelvesFor } from "./shelves";

const FRI = "2027-01-01";
const SAT = "2027-01-02";
const SUN = "2027-01-03";

const plan = (id: string, day: string, start_time: string | null): Activity =>
  ({
    id,
    title: id,
    day,
    start_time,
    category: "activity",
    status: "planned",
  }) as Activity;

const look = (id: string, over: Partial<OutfitView>): OutfitView =>
  ({
    id,
    name: id,
    own_name: id,
    person_id: "maya",
    day: null,
    day_place: null,
    time_of_day: null,
    pieces: [{ id: "coat", name: "Coat" }],
    looks: [[{ id: "coat", name: "Coat" }]],
    plans: [],
    ...over,
  }) as unknown as OutfitView;

const maya = { id: "maya", name: "Maya" } as Person;
const ski = plan("Ski", SAT, "09:30");
const lunch = plan("Lunch", SAT, "12:30");
const walk = plan("Walk", SUN, "10:00");

const shelves = (outfits: OutfitView[]) =>
  shelvesFor({
    days: [FRI, SAT, SUN],
    outfits,
    activities: [ski, lunch, walk],
    person: maya,
    people: [maya],
  });
/** The days whose shelf takes this look anywhere. */
const goesTo = (outfit: OutfitView) => {
  const all = carryDays(shelves([outfit]));
  const kind = all.flatMap(({ stands }) => stands).find(({ carry }) => carry)
    ?.carry?.kind;
  return all
    .filter(({ takes }) => takes.includes(kind as string))
    .map(({ day }) => day);
};

describe("where a look can be carried", () => {
  it("goes anywhere without a plan", () => {
    expect(goesTo(look("Knit", { day: SAT, day_place: 600 }))).toEqual([
      FRI,
      SAT,
      SUN,
    ]);
    expect(goesTo(look("Spare", {}))).toEqual([FRI, SAT, SUN, null]);
  });

  it("goes to other days when it is worn to a plan", () => {
    expect(goesTo(look("Red jacket", { plans: [ski, lunch] }))).toEqual([
      FRI,
      SUN,
    ]);
  });

  it("only goes to other plans when it is worn on several days", () => {
    expect(goesTo(look("Red jacket", { plans: [ski, walk] }))).toEqual([]);
  });

  it("leaves all the plans of the day it is taken from", () => {
    const [, saturday] = carryDays(
      shelves([look("Red jacket", { plans: [ski, lunch, walk] })]),
    );
    expect(saturday.stands[0].carry).toMatchObject({
      plans: ["Ski", "Lunch"],
      own: { day: null, place: null },
    });
  });

  it("moves between the parts of one day only without a plan", () => {
    const [, { stands }] = shelves([look("Red jacket", { plans: [ski] })]);
    const [morning] = carryParts(SAT, partShelves(stands, [ski]));
    expect(morning).toMatchObject({ label: "the morning", until: 720 });
    expect(morning.takes).not.toContain(morning.stands[0].carry?.kind);
  });
});

describe("onto the hanger of a plan", () => {
  const worn = (...plans: string[]) => ({ plans }) as Carry;
  it("leaves the plan it was worn to", () => {
    expect(ontoPlan(worn("ski"), "dinner", true)).toMatchObject({
      on: ["dinner"],
      off: ["ski"],
    });
  });
  it("is worn to one more when it stands for several that day", () => {
    expect(ontoPlan(worn("ski", "lunch"), "dinner", true).off).toEqual([]);
    expect(ontoPlan(worn("ski", "lunch"), "walk", false).off).toHaveLength(2);
  });
});

describe("placeAmong", () => {
  const day = { from: 240, until: 1680 };
  it("goes halfway between two", () => {
    expect(placeAmong(day, 600, 700)).toBe(650);
  });
  it("has room at both ends, also in the small hours", () => {
    expect(placeAmong(day, undefined, 600)).toBe(420);
    expect(placeAmong(day, 600)).toBe(1140);
    expect(placeAmong(day)).toBe(960);
    expect(placeAmong(day, undefined, 120)).toBe(90);
    expect(placeAmong(day, 1700)).toBeGreaterThan(1700);
  });
  it("comes after two at the same time", () => {
    expect(placeAmong(day, 780, 780)).toBe(781);
  });
});

describe("movedWords", () => {
  const saturday = { day: SAT, label: "Saturday" };
  it("names the day, or what it stands beside on its own day", () => {
    expect(movedWords(false, saturday, "Ski")).toBe("Now worn on Saturday");
    expect(movedWords(false, { day: null, label: "Any day" })).toBe(
      "Now worn any day",
    );
    expect(movedWords(true, saturday, "Ski", "Dinner")).toBe(
      "Now before Dinner",
    );
    expect(movedWords(true, saturday, "Ski")).toBe("Now after Ski");
    expect(movedWords(true, { day: SAT, label: "the evening" })).toBe(
      "Now worn in the evening",
    );
  });
});
