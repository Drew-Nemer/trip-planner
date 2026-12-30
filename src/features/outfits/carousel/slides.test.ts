import { describe, expect, it } from "vitest";
import type { Activity, Person } from "@/lib/database.types";
import type { OutfitView } from "../queries";
import { openAt, slidesFor } from "./slides";

const DAYS = ["2027-01-01", "2027-01-02"];

const plan = (id: string, over: Partial<Activity>): Activity =>
  ({
    id,
    title: id,
    day: DAYS[0],
    start_time: null,
    category: "activity",
    status: "planned",
    ...over,
  }) as Activity;

const coat = { id: "coat", name: "Coat", packed: false };
const look = (id: string, over: Partial<OutfitView>): OutfitView =>
  ({
    id,
    name: id,
    own_name: id,
    person_id: "maya",
    day: null,
    day_place: null,
    time_of_day: null,
    pieces: [coat],
    looks: [[coat]],
    plans: [],
    ...over,
  }) as unknown as OutfitView;

const maya = { id: "maya", name: "Maya", avatar: null } as Person;
const alex = { id: "alex", name: "Alex", avatar: null } as Person;
const ski = plan("Ski", { start_time: "09:30" });
const dinner = plan("Dinner", { start_time: "19:30", category: "food" });
const brunch = plan("Brunch", {
  day: DAYS[1],
  start_time: "11:00",
  category: "food",
});

const slides = (
  outfits: OutfitView[],
  activities: Activity[] = [],
  shown: (Person | null)[] = [maya],
) =>
  slidesFor({ days: DAYS, outfits, activities, people: [maya, alex], shown });

describe("slidesFor", () => {
  it("goes through the trip in order, days first and then hours", () => {
    const all = slides(
      [
        look("Dress", { plans: [brunch] }),
        look("Sweater", { day: DAYS[0], day_place: 900 }),
        look("Ski jacket", { plans: [ski] }),
      ],
      [brunch, ski],
    );
    expect(all.map(({ title }) => title)).toEqual(["Ski", "Sweater", "Brunch"]);
    expect(all.map(({ when }) => when)).toEqual([
      "Fri 9:30 AM",
      "Friday",
      "Sat 11 AM",
    ]);
  });

  it("keeps a plan nobody has a look for, to choose one", () => {
    const [only] = slides([], [dinner]);
    expect(only).toMatchObject({ key: "Dinner", dressed: [], started: null });
  });

  it("knows the look that was started with nothing on it yet", () => {
    const bare = look("Bare", { plans: [dinner], pieces: [], looks: [[]] });
    const [only] = slides([bare], [dinner]);
    expect(only).toMatchObject({ dressed: [], started: "Bare" });
  });

  it("puts two people who go to one plan side by side", () => {
    const outfits = [
      look("Hers", { plans: [dinner] }),
      look("Alex's", { plans: [dinner], person_id: "alex" }),
      look("Alex skis", { plans: [ski], person_id: "alex" }),
    ];
    const all = slides(outfits, [ski, dinner], [maya, alex]);
    const who = all.map(({ dressed }) => dressed.map(({ name }) => name));
    expect(who).toEqual([["Alex"], ["Maya", "Alex"]]);
  });

  it("gives a look that is anybody's to one of them only", () => {
    const shared = look("Shared", { plans: [dinner], person_id: null });
    const all = slides([shared], [dinner], [maya, alex]);
    expect(all.map(({ dressed }) => dressed.length)).toEqual([1]);
  });

  it("shows two looks of hers for one plan one after the other", () => {
    const outfits = [
      look("Red", { plans: [dinner] }),
      look("Black", { plans: [dinner] }),
    ];
    const all = slides(outfits, [dinner]);
    expect(all.map(({ dressed }) => dressed[0].outfitId)).toEqual([
      "Red",
      "Black",
    ]);
    expect(new Set(all.map(({ key }) => key)).size).toBe(2);
  });

  it("counts what is not packed, over all the choices", () => {
    const [only] = slides([look("Dress", { plans: [dinner] })], [dinner]);
    expect(only.dressed[0].toPack[0].map(({ name }) => name)).toEqual(["Coat"]);
  });
});

describe("openAt", () => {
  const all = slides(
    [look("Ski jacket", { plans: [ski] })],
    [ski, dinner, brunch],
  );

  it("opens at the plan or the look that is named", () => {
    expect(openAt(all, "Brunch", null)).toBe(2);
    expect(openAt(all, "Ski jacket", null)).toBe(0);
  });

  it("opens at the first look of the day she came from", () => {
    const now = { today: DAYS[0], minutes: 720 };
    expect(openAt(all, DAYS[1], now)).toBe(2);
    expect(openAt(all, DAYS[1], null)).toBe(2);
    expect(openAt(all, DAYS[0], now)).toBe(1);
  });

  it("opens beside a day that has no looks of its own", () => {
    expect(openAt(all, "2026-12-30", null)).toBe(0);
    expect(openAt(all, "2027-01-05", null)).toBe(2);
    expect(openAt(slides([], []), "2027-01-05", null)).toBe(0);
  });

  it("opens at the next look from now, and else at the first", () => {
    expect(openAt(all, undefined, { today: DAYS[0], minutes: 720 })).toBe(1);
    expect(openAt(all, "gone", { today: "2027-02-01", minutes: 0 })).toBe(0);
    expect(openAt(all, undefined, null)).toBe(0);
  });
});
