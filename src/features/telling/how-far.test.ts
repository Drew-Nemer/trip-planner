import { describe, expect, it } from "vitest";
import {
  dinner,
  FRI,
  lodge,
  MON,
  PLACES,
  plan,
  SAT,
  SUN,
  skating,
} from "@/features/itinerary/test-plans";
import type { PlanTiming } from "@/features/travel/timing";
import type { Way } from "@/features/travel/ways";
import { withAnswers } from "./answers";
import { readTold } from "./by-rules";
import { askOf } from "./questions";
import { facts } from "./test-trip";
import { workOut } from "./work-out";

const PLANS = [
  lodge(),
  skating({ title: "Skating at the rink", day: SAT }),
  dinner({ title: "Dinner at Doc Ponds", day: SAT, ...PLACES.summit }),
  plan({ title: "Spa", day: SUN, start_time: "10:00", location: null }),
  plan({
    title: "Train to Boston",
    category: "travel",
    travel_mode: "train",
    day: MON,
    start_time: "12:00",
    ...PLACES.rink,
  }),
];
const [inn, rink, docPonds] = PLANS;
const TIMES = new Map([
  [
    docPonds.id,
    {
      travelMinutes: 25,
      guess: false,
      far: { miles: 12.4, guess: false },
      mode: "drive",
      from: "Skating at the rink",
      fromId: rink.id,
    } as PlanTiming,
  ],
]);
const WAY = {
  mode: "walk",
  minutes: 23,
  guess: true,
  far: { miles: 1.1, guess: true },
} satisfies Partial<Way>;

async function ask(question: string, times = TIMES, plans = PLANS) {
  const trip = facts({ plans });
  const told = workOut(readTold(question, trip.around), trip);
  const asked: string[][] = [];
  const { heard, rest } = await withAnswers(told, trip, {
    times: async () => times,
    toBook: async () => [],
    between: async (from, to) => {
      asked.push([from.id, to.id]);
      return WAY;
    },
  });
  expect(heard).toEqual([]);
  expect(rest).toHaveLength(1);
  return { why: rest[0].why, asked };
}

describe("what is asked when it is how far", () => {
  it.each([
    ["How far is the rink from the lodge?", "the rink", "the lodge"],
    ["how far away is the rink from our hotel", "the rink", "our hotel"],
    ["How far is it from the lodge to the rink?", "the rink", "the lodge"],
    ["How far is it to the rink?", "the rink", undefined],
    ["How far is the rink?", "the rink", undefined],
    ["How far away is dinner?", "dinner", undefined],
    ["How far apart are the lodge and the rink?", "the rink", "the lodge"],
    [
      "What's the distance between the lodge and dinner?",
      "dinner",
      "the lodge",
    ],
    ["How long does it take from the rink to dinner?", "dinner", "the rink"],
    ["How long will it take us to get to the spa?", "the spa", undefined],
    ["How long is the drive to dinner from the spa?", "dinner", "the spa"],
    ["How many miles is it to the rink?", "the rink", undefined],
    ["How far do we have to walk to dinner?", "dinner", undefined],
    ["How long of a walk is it to dinner?", "dinner", undefined],
  ])("%s", (question, to, from) => {
    expect(askOf(question)).toEqual({ ask: "far", to, ...(from && { from }) });
  });

  it.each([
    "How long does it take to get ready?",
    "How long does it take to pack?",
    "How long is the ski lesson?",
    "How far is it?",
    "How far in advance do we book the spa?",
  ])("is not in %s", (question) => {
    expect(askOf(question)).toBeNull();
  });
});

describe("how far it is", () => {
  it("is from one plan to the other when both are said", async () => {
    expect(await ask("How far is the rink from the lodge?")).toEqual({
      why: "Skating at the rink: about 1 mile, 23 min on foot from Pine Lodge.",
      asked: [[inn.id, rink.id]],
    });
  });

  it("is from the plan before, as that plan has it", async () => {
    expect(await ask("How far is it to dinner?")).toEqual({
      why: "Dinner at Doc Ponds: 12 miles, 25 min drive from Skating at the rink.",
      asked: [],
    });
  });

  it("is from where they are staying when nothing comes before", async () => {
    const { why } = await ask("How far is the rink?");
    expect(why).toMatch(/from Pine Lodge\.$/);
  });

  it("says what is missing, and gives no number", async () => {
    const { why, asked } = await ask("How far is the spa from the rink?");
    expect(why).toBe(
      "Spa has no place yet. Add its address to see how far it is.",
    );
    expect(asked).toEqual([]);
  });

  it("asks for the full address of a place the map did not find", async () => {
    const plans = [inn, dinner({ title: "Dinner", lat: null, lon: null })];
    expect((await ask("How far is dinner?", TIMES, plans)).why).toBe(
      "Dinner isn’t on the map yet. Its full address would help.",
    );
  });

  it("knows only what is on the trip", async () => {
    expect((await ask("How far is the airport?")).why).toBe(
      "Nothing on your plan is called “airport”.",
    );
  });

  it("does not take the station for the town the train goes to", async () => {
    expect((await ask("How far is Boston?")).why).toBe(
      "How far it is to Boston isn’t known yet.",
    );
    expect((await ask("How far is the train from the lodge?")).why).toMatch(
      /^Train to Boston: about 1 mile/,
    );
  });

  it("does not say from home what is from somewhere else", async () => {
    expect((await ask("How far is dinner from home?")).why).toBe(
      "How far it is to Dinner at Doc Ponds from home isn’t known yet.",
    );
    const fromHome = new Map([
      [
        inn.id,
        {
          travelMinutes: 260,
          guess: false,
          mode: "drive",
          from: "home",
          fromId: "home",
        } as PlanTiming,
      ],
    ]);
    expect((await ask("How far is the lodge from home?", fromHome)).why).toBe(
      "Pine Lodge: 4 hr 20 min drive from home.",
    );
  });

  it("goes from the plan of the same day", async () => {
    const friday = skating({ title: "Skating at the rink", day: FRI });
    const { asked } = await ask(
      "How far is it from the rink to dinner?",
      TIMES,
      [friday, ...PLANS],
    );
    expect(asked).toEqual([[rink.id, docPonds.id]]);
  });
});
