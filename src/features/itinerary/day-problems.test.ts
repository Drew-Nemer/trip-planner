import { describe, expect, it } from "vitest";
import { legKey, type PlanTiming, pointKey } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { dayContext } from "./day-problems";
import {
  dinner,
  lodge,
  PLACES,
  plan,
  SAT,
  SUN,
  skating,
  TRIP,
} from "./test-plans";
import { checkTrip, findingsFor, type TripCheckOptions } from "./trip-check";

const PAIRS = ["clash", "missed", "tight", "ready", "close"];

const between = (plans: Activity[], options: TripCheckOptions = {}) =>
  checkTrip(TRIP, [lodge(), ...plans], options).filter(({ kind }) =>
    PAIRS.includes(kind),
  );

const drive = (
  from: { lat: number; lon: number },
  to: { lat: number; lon: number },
  minutes: number,
) => new Map([[legKey(pointKey(from), pointKey(to)), minutes]]);

const timing = (fields: Partial<PlanTiming>): PlanTiming => ({
  travelMinutes: 10,
  guess: false,
  spareMinutes: 10,
  departs: null,
  from: "Pine Lodge",
  leaveBy: null,
  getReadyBy: null,
  changing: false,
  mode: "drive",
  locked: false,
  ...fields,
});

describe("two plans at once", () => {
  it("says how much they overlap and moves the later one", () => {
    const later = dinner();
    const [found, ...rest] = between([skating(), later]);
    expect(rest).toEqual([]);
    expect(found).toMatchObject({
      kind: "clash",
      weight: "fix",
      on: later.id,
      text: "Dinner starts at 7 PM, while Skating runs until 7:30 PM.",
      short: "Overlaps Skating by 30 min",
      fix: {
        do: "times",
        words: "Move Dinner to 7:30 PM",
        planId: later.id,
        from: { start_time: "19:00", end_time: "20:30" },
        to: { start_time: "19:30", end_time: "21:00" },
      },
    });
    expect(findingsFor([found], later.id)).toEqual([found]);
  });

  it("never moves what is booked: the other plan gives way", () => {
    const first = skating();
    const [found] = between([first, dinner({ status: "booked" })]);
    expect(found.fix).toMatchObject({
      do: "times",
      planId: first.id,
      words: "End Skating at 7 PM",
      to: { start_time: "17:30", end_time: "19:00" },
    });
  });

  it("opens the plan when neither can move", () => {
    const table = dinner({ status: "booked" });
    const [found] = between([skating({ status: "booked" }), table]);
    expect(found.fix).toEqual({
      do: "open",
      words: "Open it",
      planId: table.id,
    });
  });

  it("is fine when nobody is at both", () => {
    expect(between([skating(), dinner()], { apart: () => true })).toEqual([]);
  });

  it.each([
    ["lunch in a day's skiing", { title: "Lunch", category: "food" }, {}],
    ["a photo on the way round", { title: "Sunset", category: "photo" }, {}],
    ["a lesson in a day's skiing", { title: "Ski lesson" }, {}],
    [
      "something during an afternoon in",
      { title: "Board games" },
      { title: "Quiet day in", category: "downtime" },
    ],
  ] as const)("is fine with %s", (_, inner, outer) => {
    expect(
      between([
        plan({
          title: "Skiing",
          start_time: "09:00",
          end_time: "16:00",
          ...outer,
        }),
        plan({ start_time: "12:00", end_time: "13:00", ...inner }),
      ]),
    ).toEqual([]);
  });

  it("is not fine with a table in town during a day's skiing", () => {
    const [found] = between([
      plan({ title: "Skiing", start_time: "13:00", end_time: "15:30" }),
      plan({ title: "Late lunch", category: "food", start_time: "15:00" }),
    ]);
    expect(found.kind).toBe("clash");
  });

  it("reads a night out into the next day", () => {
    const [found] = between([
      plan({
        title: "Night train",
        category: "travel",
        start_time: "22:00",
        end_time: "09:30",
      }),
      plan({ title: "Museum", day: SUN, start_time: "09:00" }),
    ]);
    expect(found).toMatchObject({
      kind: "clash",
      day: SUN,
      short: "Overlaps Night train by 30 min",
    });
  });
});

describe("getting from one plan to the next", () => {
  const late = () => [
    skating({ start_time: "15:00", end_time: "18:30" }),
    dinner({ start_time: "18:45", end_time: null, ...PLACES.summit }),
  ];

  it("goes by the road time once it is known", () => {
    const [found] = between(late(), {
      drives: drive(PLACES.rink, PLACES.summit, 35),
    });
    expect(found).toMatchObject({
      kind: "tight",
      weight: "look",
      text: "Skating ends at 6:30 PM and Dinner starts at 6:45 PM, with about 35 min of travel between them.",
      short: "About 20 min late from Skating",
      fix: { words: "Move Dinner to 7:15 PM" },
    });
  });

  it("uses a road the other way round", () => {
    const [found] = between(late(), {
      drives: drive(PLACES.summit, PLACES.rink, 35),
    });
    expect(found.short).toBe("About 20 min late from Skating");
  });

  it("matters more for a booking", () => {
    const [first, second] = late();
    const [found] = between([first, { ...second, status: "booked" }], {
      drives: drive(PLACES.rink, PLACES.summit, 35),
    });
    expect(found.weight).toBe("fix");
    expect(found.fix).toMatchObject({ words: "End Skating at 6 PM" });
  });

  it("says when it only goes by the map, and lets small gaps be", () => {
    const [first, second] = late();
    const [found] = between([
      first,
      { ...second, start_time: "18:30", status: "booked" },
    ]);
    expect(found.text).toMatch(/they look about \d+ min apart on the map/);
    expect(between([first, { ...second, ...PLACES.rink }])).toEqual([]);
    // 30 minutes away in a guess, with 25 to do it in: not worth a word.
    expect(between([first, { ...second, start_time: "18:55" }])).toEqual([]);
  });

  it("takes the traveller's own time as it is", () => {
    const [found] = between([
      skating(),
      dinner({ start_time: "19:45", travel_minutes: 25 }),
    ]);
    expect(found).toMatchObject({
      kind: "tight",
      weight: "fix",
      short: "10 min late from Skating",
    });
  });

  it("adds no drive to a journey that is a plan of its own", () => {
    expect(
      between([
        skating({ end_time: "18:30" }),
        plan({
          title: "Drive to town",
          category: "travel",
          start_time: "18:30",
          end_time: "19:00",
          ...PLACES.summit,
        }),
        dinner({ ...PLACES.summit }),
      ]),
    ).toEqual([]);
  });

  it("looks past a plan with no end only when it can", () => {
    // Nobody said when the drink is over, so nothing can be too late.
    expect(
      between([
        skating({ start_time: "15:00", end_time: "17:00" }),
        plan({ title: "Drinks", category: "food", start_time: "18:30" }),
        dinner({ ...PLACES.summit }),
      ]),
    ).toEqual([]);
  });
});

describe("a ride with no time to get in", () => {
  const ride = (fields: Partial<Activity> = {}) =>
    plan({
      title: "Taxi to the lodge",
      category: "travel",
      start_time: "19:15",
      ...PLACES.lodge,
      ...fields,
    });
  const tour = plan({
    title: "Night tour",
    start_time: "17:00",
    end_time: "19:00",
    ...PLACES.summit,
  });
  const drives = new Map([
    ...drive(PLACES.summit, PLACES.lodge, 25),
    ...drive(PLACES.lodge, PLACES.rink, 20),
  ]);

  it("counts the road, and the way on from where it ends", () => {
    const [found, ...rest] = between(
      [tour, ride(), dinner({ start_time: "19:40", end_time: null })],
      { drives },
    );
    expect(rest).toEqual([]);
    expect(found).toMatchObject({
      kind: "tight",
      weight: "look",
      text: "Taxi to the lodge gets in at about 7:40 PM and Dinner starts at 7:40 PM, about 20 min from there.",
      short: "About 20 min late from Taxi to the lodge",
      fix: { words: "Move Dinner to 8 PM" },
    });
  });

  it("lets a few minutes go, since the road is an estimate", () => {
    const evening = dinner({ start_time: "19:50", end_time: null });
    expect(between([tour, ride(), evening], { drives })).toEqual([]);
  });

  it("holds them to a time they typed themselves", () => {
    const [found] = between(
      [
        tour,
        ride({ travel_minutes: 40 }),
        dinner({ start_time: "19:50", end_time: null, ...PLACES.lodge }),
      ],
      { drives },
    );
    expect(found).toMatchObject({
      kind: "tight",
      text: "Taxi to the lodge gets in at 7:55 PM and Dinner starts at 7:50 PM.",
    });
  });

  it("does not count how long a drive takes as the way to it", () => {
    expect(
      between([
        skating({ end_time: "18:30" }),
        ride({ start_time: "18:30", travel_minutes: 20 }),
      ]),
    ).toEqual([]);
  });

  it("goes on from where a ride ends that has both its times", () => {
    const [found] = between(
      [ride({ end_time: "19:40" }), dinner({ start_time: "19:45" })],
      { drives },
    );
    expect(found).toMatchObject({
      kind: "tight",
      text: "Taxi to the lodge gets in at 7:40 PM and Dinner starts at 7:45 PM, with about 20 min of travel between them.",
    });
  });
});

describe("trains, planes and getting ready", () => {
  it("notices a train that leaves before the bus gets in", () => {
    const [found] = between([
      plan({
        title: "Bus to the station",
        category: "travel",
        start_time: "09:00",
        end_time: "10:10",
      }),
      plan({
        title: "Train to the city",
        category: "travel",
        travel_mode: "train",
        status: "booked",
        start_time: "10:00",
        end_time: "13:00",
      }),
    ]);
    expect(found).toMatchObject({
      kind: "missed",
      weight: "fix",
      text: "Train to the city leaves at 10 AM, while Bus to the station gets in at 10:10 AM.",
      short: "Leaves before Bus to the station gets in",
      fix: { do: "open" },
    });
  });

  it("notices little time before a flight", () => {
    const [found] = between([
      plan({
        title: "Brunch",
        category: "food",
        start_time: "10:00",
        end_time: "11:15",
      }),
      plan({
        title: "Flight home",
        category: "travel",
        travel_mode: "plane",
        status: "booked",
        start_time: "12:00",
      }),
    ]);
    expect(found).toMatchObject({
      kind: "close",
      weight: "look",
      short: "Only 45 min before it leaves",
    });
  });

  it("leaves time to change after the snow", () => {
    const evening = dinner({ start_time: "19:45" });
    const timings = new Map([
      [evening.id, timing({ leaveBy: "19:30", getReadyBy: "18:45" })],
    ]);
    const [found] = between([skating({ end_time: "19:15" }), evening], {
      timings,
    });
    expect(found).toMatchObject({
      kind: "ready",
      weight: "look",
      text: "Getting ready for Dinner starts at 6:45 PM, while Skating runs until 7:15 PM.",
      short: "30 min short to get ready",
      fix: { words: "Move Dinner to 8:15 PM" },
    });
  });

  it("trusts them to dress before breakfast", () => {
    const ski = plan({ title: "Skiing", start_time: "09:30" });
    expect(
      between(
        [
          plan({
            title: "Breakfast",
            category: "food",
            start_time: "08:00",
            end_time: "09:00",
          }),
          ski,
        ],
        { timings: new Map([[ski.id, timing({ getReadyBy: "08:25" })]]) },
      ),
    ).toEqual([]);
  });
});

describe("a day under way", () => {
  it("says nothing about what is over, and moves nothing into the past", () => {
    const first = skating({ start_time: "13:00", end_time: "15:30" });
    const second = plan({
      title: "Snowshoe loop",
      start_time: "15:00",
      end_time: "16:00",
      status: "booked",
    });
    expect(between([first, second], { from: SUN })).toEqual([]);
    const [found] = between([first, second], { from: SAT, minute: 14 * 60 });
    // Not "Move Skating to 12 PM": it is already 2 PM.
    expect(found.fix).toMatchObject({ words: "End Skating at 3 PM" });
  });
});

describe("dayContext", () => {
  it("keeps getting ready as a length, not a time of day", () => {
    const evening = dinner();
    const { ready } = dayContext([evening], {
      timings: new Map([
        [evening.id, timing({ getReadyBy: "18:00", changing: true })],
      ]),
    });
    expect(ready.get(evening.id)).toEqual({ minutes: 60, changing: true });
  });
});
