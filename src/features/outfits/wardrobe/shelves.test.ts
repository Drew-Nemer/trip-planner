import { describe, expect, it } from "vitest";
import type { Activity, Person } from "@/lib/database.types";
import type { OutfitView } from "../queries";
import { partShelves, standsBetween, stepOver } from "./one-day";
import { countLooks, lookFor, mainPlan, nextLook, shelvesFor } from "./shelves";

const DAYS = ["2027-01-01", "2027-01-02", "2027-01-03"];

const plan = (id: string, over: Partial<Activity>): Activity =>
  ({
    id,
    title: id,
    day: DAYS[1],
    start_time: null,
    category: "activity",
    status: "planned",
    ...over,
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
const alex = { id: "alex", name: "Alex" } as Person;
const ski = plan("Ski", { start_time: "09:30" });
const dinner = plan("Dinner", { start_time: "19:30", category: "food" });

const shelves = (
  outfits: OutfitView[],
  activities: Activity[] = [],
  person: Person | null = maya,
) =>
  shelvesFor({ days: DAYS, outfits, activities, person, people: [maya, alex] });

const names = (all: ReturnType<typeof shelves>) =>
  all.map(({ stands }) => stands.map(({ name }) => name));

describe("shelvesFor", () => {
  it("has a shelf for every day, empty or not", () => {
    expect(names(shelves([]))).toEqual([[], [], []]);
  });

  it("leaves out a look that was only started, unless it is on the stage", () => {
    const started = look("started", {
      ...{ day: DAYS[1], day_place: 900, own_name: null, pieces: [] },
      looks: [[]],
    });
    expect(names(shelves([started]))).toEqual([[], [], []]);
    const all = shelvesFor({
      ...{ days: DAYS, outfits: [started], activities: [] },
      ...{ person: maya, people: [maya, alex], dressing: "started" },
    });
    expect(names(all)).toEqual([[], ["New outfit"], []]);
    const named = { ...started, own_name: "Something warm" };
    expect(names(shelves([named]))).toEqual([[], ["Something warm"], []]);
  });

  it("puts a look on the day of its plan, in the order of the day", () => {
    const all = shelves([
      look("Black dress", { plans: [dinner] }),
      look("After ski", { day: DAYS[1], day_place: 900 }),
      look("Red jacket", { plans: [ski] }),
    ]);
    expect(names(all)[1]).toEqual(["Red jacket", "After ski", "Black dress"]);
  });

  it("stands a look on each day it is worn", () => {
    const again = { ...ski, id: "Ski again", day: DAYS[2] };
    const all = shelves([look("Red jacket", { plans: [ski, again] })]);
    expect(names(all)).toEqual([[], ["Red jacket"], ["Red jacket"]]);
    expect(countLooks(all)).toBe("1 outfit");
  });

  it("calls a look without a name by that day's plan", () => {
    const again = plan("More skiing", { day: DAYS[2] });
    const all = shelves([look("Ski", { own_name: null, plans: [ski, again] })]);
    expect(names(all)).toEqual([[], ["Ski"], ["More skiing"]]);
  });

  it("keeps looks with no day on a shelf of their own, last", () => {
    const all = shelves([look("Spare", {})]);
    expect(all.at(-1)).toMatchObject({
      day: null,
      stands: [{ name: "Spare" }],
    });
  });

  it("leaves out the other person's looks, and keeps anyone's", () => {
    const all = shelves([
      look("Alex’s", { person_id: "alex", day: DAYS[0] }),
      look("Anyone’s", { person_id: null, day: DAYS[0] }),
    ]);
    expect(names(all)[0]).toEqual(["Anyone’s"]);
  });

  it("shows a plan with nothing chosen between the looks around it", () => {
    const all = shelves([look("Red jacket", { plans: [ski] })], [ski, dinner]);
    expect(all[1].stands).toMatchObject([
      { name: "Red jacket" },
      { name: "Dinner", outfit: null },
    ]);
    expect(countLooks(all)).toBe("1 outfit, 1 to choose");
    expect(countLooks(all, true)).toBe("1 to choose");
  });

  it("counts a look with nothing on yet as still to choose, once", () => {
    const again = { ...ski, id: "Ski again", day: DAYS[2] };
    const all = shelves([
      look("Started", { plans: [ski, again], pieces: [], looks: [[]] }),
    ]);
    expect(countLooks(all)).toBe("1 outfit to choose");
  });
});

describe("mainPlan", () => {
  it("is the thing to do, over the meal and the drive", () => {
    const drive = plan("Drive", { category: "travel", start_time: "08:00" });
    expect(mainPlan([dinner, drive, ski])).toBe(ski);
    expect(mainPlan([dinner, drive])).toBe(dinner);
    expect(mainPlan([])).toBeNull();
  });
});

describe("one day", () => {
  const { stands } = shelves(
    [
      look("Red jacket", { plans: [ski] }),
      look("After ski", { day: DAYS[1], day_place: 900 }),
    ],
    [ski, dinner],
  )[1];

  it("spreads the day over morning, afternoon and evening", () => {
    const up = plan("Wake up", { start_time: "07:15" });
    expect(partShelves(stands, [up])).toMatchObject([
      { label: "Morning", line: "Get up 7:15 AM", stands: [stands[0]] },
      { label: "Afternoon", line: null, stands: [stands[1]] },
      { label: "Evening", line: null, stands: [stands[2]] },
    ]);
  });

  it("says what a look without a plan stands between", () => {
    expect(standsBetween(stands[1], stands)).toBe(
      "After Red jacket, before Dinner",
    );
    expect(standsBetween(stands[0], stands)).toBe("Before After ski");
    expect(standsBetween(stands[0], [stands[0]])).toBeNull();
  });

  it("moves a look past its neighbour, and no further than the day", () => {
    const earlier = stepOver(stands[1], stands, "earlier");
    expect(earlier?.past).toBe("Red jacket");
    expect(earlier?.place).toBeLessThan(stands[0].place);
    const later = stepOver(stands[1], stands, "later");
    expect(later?.place).toBeGreaterThan(stands[2].place);
    expect(stepOver(stands[0], stands, "earlier")).toBeNull();
  });

  it("still moves past two that stand at the same time", () => {
    const same = [stands[0], { ...stands[0], name: "Twin" }, stands[2]];
    const step = stepOver(stands[2], same, "earlier");
    expect(step?.place).toBeLessThan(stands[0].place);
  });
});

describe("the look on the stage", () => {
  const all = shelves(
    [
      look("ski", { plans: [ski] }),
      look("dinner", { plans: [dinner] }),
      look("home", { day: DAYS[2] }),
    ],
    [ski, dinner],
  );
  const at = (today: string, minutes: number) =>
    nextLook(all, { today, minutes })?.id;

  it("is the first of the trip before it starts, and once it is over", () => {
    expect(nextLook(all, null)?.id).toBe("ski");
    expect(at("2026-12-28", 600)).toBe("ski");
    expect(at("2027-02-01", 600)).toBe("ski");
  });

  it("is the next one she wears during the trip", () => {
    expect(at(DAYS[1], 8 * 60)).toBe("ski");
    expect(at(DAYS[1], 12 * 60)).toBe("dinner");
    expect(at(DAYS[1], 22 * 60)).toBe("home");
  });

  it("is one with something on, if there is any", () => {
    const bare = look("bare", { day: DAYS[0], pieces: [], looks: [[]] });
    expect(
      nextLook(shelves([bare, look("home", { day: DAYS[2] })]), null)?.id,
    ).toBe("home");
    expect(nextLook(shelves([bare]), null)?.id).toBe("bare");
    expect(nextLook(shelves([]), null)).toBeNull();
  });
});

describe("lookFor", () => {
  const breakfast = plan("Breakfast", {
    start_time: "07:30",
    category: "food",
  });

  it("is the thing to do, not the breakfast before it", () => {
    expect(lookFor(look("Warm", { plans: [breakfast, ski] }))).toBe(ski);
    expect(lookFor(look("Warm", { plans: [breakfast] }))).toBe(breakfast);
  });

  it("is the plan its own name speaks of", () => {
    const sights = plan("Sightseeing", { start_time: "16:30" });
    const pub = plan("Dinner at a pub", { category: "food" });
    const both = { plans: [sights, pub] };
    expect(lookFor(look("Pub dinner", both))).toBe(pub);
    expect(lookFor(look("Blue", both))).toBe(sights);
  });

  it("is the first plan when it is only called after that one", () => {
    const unnamed = look("Breakfast", {
      own_name: null,
      plans: [ski, breakfast],
    });
    expect(lookFor(unnamed)).toBe(breakfast);
  });

  it("is a journey when that is all there is", () => {
    const coach = plan("Coach", { category: "travel" });
    expect(lookFor(look("Comfy", { plans: [coach] }))).toBe(coach);
  });

  it("goes by the day, and by its first one when none is named", () => {
    const again = plan("Skating", { day: DAYS[2] });
    const both = look("Warm", { plans: [breakfast, again] });
    expect(lookFor(both)).toBe(breakfast);
    expect(lookFor(both, DAYS[2])).toBe(again);
    expect(lookFor(look("Spare", {}))).toBeNull();
  });
});
