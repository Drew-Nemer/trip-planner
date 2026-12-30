import { describe, expect, it, vi } from "vitest";
import { buildItinerary } from "@/features/itinerary/days";
import type { OutfitView } from "@/features/outfits/queries";
import type { Activity, Person } from "@/lib/database.types";
import { readCalendar } from "./read-plans";

vi.mock("server-only", () => ({}));

const trip = { start_date: "2027-06-12", end_date: "2027-06-14" };
const NIGHTS = ["2027-06-12", "2027-06-13"];
const people = [
  { id: "ava", name: "Ava" },
  { id: "ben", name: "Ben" },
] as Person[];

const plan = (id: string, over: Partial<Activity>) =>
  ({
    id,
    title: id,
    category: "food",
    status: "planned",
    day: "2027-06-12",
    start_time: null,
    end_time: null,
    end_day: null,
    location: null,
    travel_mode: null,
    goers: null,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  }) as Activity;

const look = (id: string, person_id: string, plans: Activity[]) => {
  const pieces = [{ id: `${id} dress`, packed: false }];
  return {
    id,
    name: id,
    own_name: null,
    person_id,
    day: null,
    time_of_day: null,
    choice_count: 1,
    chosen_choice: null,
    pieces,
    looks: [pieces],
    plans,
  } as unknown as OutfitView;
};

const read = (
  activities: Activity[],
  outfits: OutfitView[] = [],
  over: Partial<Parameters<typeof readCalendar>[0]> = {},
) =>
  readCalendar({
    itinerary: buildItinerary(trip, activities),
    activities,
    outfits,
    people,
    who: undefined,
    withLooks: true,
    nights: NIGHTS,
    highOn: () => null,
    isSnowyOn: () => false,
    ...over,
  });

const lunch = plan("Lunch", { start_time: "12:00:00", end_time: "13:00:00" });
const dinner = plan("Dinner", { start_time: "19:00:00" });

describe("looks on the calendar", () => {
  it("stand where they change, not on every plan", () => {
    const [day] = read([lunch, dinner], [look("blue", "ava", [lunch, dinner])]);
    expect(day.plans.map(({ changes }) => changes)).toEqual([["blue"], []]);
    expect(day.plans.map(({ worn }) => worn)).toEqual([["blue"], ["blue"]]);
  });

  it("are missed on a plan that wants one, and not on a maybe", () => {
    const maybe = plan("Spa", { status: "idea", start_time: "15:00:00" });
    const [day] = read([lunch, maybe, dinner], [look("blue", "ava", [lunch])]);
    expect(day.plans.map(({ isBare }) => isBare)).toEqual([false, false, true]);
  });

  it("are missed on a journey only once a look was made for it", () => {
    const coach = plan("Coach", { category: "travel", start_time: "09:00:00" });
    const bareness = (looks: Parameters<typeof read>[1]) =>
      read([coach, lunch], looks)[0].plans.map(({ isBare }) => isBare);
    const blue = look("blue", "ava", [lunch]);
    expect(bareness([blue])).toEqual([false, false]);
    const empty = { ...look("comfy", "ava", [coach]), pieces: [], looks: [[]] };
    expect(bareness([blue, empty])).toEqual([true, false]);
  });

  it("are not missed for a plan someone else goes to", () => {
    const game = plan("Dinner with the team", {
      start_time: "19:00:00",
      goers: ["ben"],
    });
    const [day] = read([lunch, game], [look("blue", "ava", [lunch])]);
    expect(day.plans[1].isBare).toBe(false);
  });

  it("wait while the one who wears them is not going", () => {
    const game = plan("Baseball", { start_time: "13:00:00", goers: ["ben"] });
    const [day] = read(
      [game, dinner],
      [look("blue", "ava", [game, dinner]), look("red", "ben", [game])],
    );
    expect(day.plans.map(({ worn }) => worn)).toEqual([["red"], ["blue"]]);
  });

  it("are gone altogether while they are switched off", () => {
    const [day] = read([lunch, dinner], [look("blue", "ava", [lunch])], {
      withLooks: false,
    });
    expect(day.plans.flatMap(({ changes }) => changes)).toEqual([]);
    expect(day.plans.some(({ isBare }) => isBare)).toBe(false);
  });
});

describe("nights on the calendar", () => {
  const inn = plan("Inn by the river", {
    category: "lodging",
    start_time: "15:00:00",
    end_day: "2027-06-13",
    end_time: "11:00:00",
  });

  it("miss a bed where no stay covers them, but not after the trip", () => {
    expect(
      read([inn, lunch]).map(({ isStayMissing }) => isStayMissing),
    ).toEqual([false, true, false]);
  });

  it("are not all marked on a trip that has nothing in it yet", () => {
    expect(read([]).some(({ isStayMissing }) => isStayMissing)).toBe(false);
  });

  it("end with a line for checking out", () => {
    const [first, second] = read([inn]);
    expect(first.tonight?.id).toBe("Inn by the river");
    expect(second.plans).toMatchObject([
      { short: "Check out", start: 660, isMoment: true, moves: false },
    ]);
  });
});

describe("checking out on the calendar", () => {
  it("comes before the journey at the same hour, and after another plan", () => {
    const inn = plan("Inn", {
      category: "lodging",
      end_day: "2027-06-13",
      end_time: "11:00:00",
    });
    const at = (id: string, over: Partial<Activity> = {}) =>
      plan(id, { day: "2027-06-13", start_time: "11:00:00", ...over });
    const order = (...on: Activity[]) =>
      read([inn, ...on])[1].plans.map(({ short }) => short);
    const travel = { category: "travel" as const };
    expect(order(at("Drive home", { ...travel, goes_to: "home" }))).toEqual([
      "Check out",
      "Drive home",
    ]);
    expect(order(at("Coffee"))).toEqual(["Coffee", "Check out"]);
    expect(
      order(at("Back to the inn", { ...travel, goes_to: "stay" })),
    ).toEqual(["Back to the inn", "Check out"]);
    expect(
      order(at("Drive to breakfast", { ...travel, start_time: "09:00:00" })),
    ).toEqual(["Drive to breakfast", "Check out"]);
  });
});

describe("a plan on the calendar", () => {
  it("says in short that she gets ready, and in full what for", () => {
    const [{ plans }] = read([
      plan("Getting ready for dinner", { category: "downtime" }),
    ]);
    expect(plans).toMatchObject([
      { title: "Getting ready for dinner", short: "Getting ready" },
    ]);
  });

  it("is left out once it was called off", () => {
    expect(read([plan("Lunch", { status: "skipped" })])[0].plans).toEqual([]);
  });

  it("goes by what it is when it begins with who goes", () => {
    const kayaks = plan("Ben: kayaks on the lake", { start_time: "14:00:00" });
    const [day] = read([kayaks]);
    expect(day.plans[0]).toMatchObject({
      short: "Kayaks on the lake",
      goers: ["ben"],
    });
  });

  it("can be dragged, unless it is a stay or done", () => {
    const [day] = read([
      lunch,
      plan("Breakfast", { status: "done", start_time: "08:00:00" }),
    ]);
    expect(day.plans.map(({ short, moves }) => [short, moves])).toEqual([
      ["Breakfast", false],
      ["Lunch", true],
    ]);
  });
});
