import { describe, expect, it } from "vitest";
import { dayStart, toMinutes } from "@/features/itinerary/slots";
import { FRI, plan as made, SAT } from "@/features/itinerary/test-plans";
import { legKey, type PlanTiming, pointKey } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import {
  canBeLate,
  type LateStop,
  lateStops,
  peopleApart,
  runLate,
} from "./late";

const plan = (id: string, start: string | null, rest: Partial<Activity> = {}) =>
  made({ id, title: id, start_time: start, ...rest });

const timing = (
  leaveBy: string | null,
  getReadyBy: string | null = null,
  spareMinutes: number | null = null,
) => ({ leaveBy, getReadyBy, spareMinutes }) as PlanTiming;

const at = (clock: string, day = SAT) => dayStart(day) + toMinutes(clock);

const stopsOf = (
  plans: Activity[],
  timings: Record<string, PlanTiming> = {},
  goers: Record<string, string[]> = {},
): LateStop[] =>
  lateStops(plans, {
    timings: new Map(Object.entries(timings)),
    tripMode: "drive",
    goers: ({ id }) => goers[id] ?? null,
  });

const late = (
  plans: Activity[],
  now: string,
  minutes: number,
  timings: Record<string, PlanTiming> = {},
) => runLate(stopsOf(plans, timings), at(now), minutes);

const starts = ({ moves }: ReturnType<typeof runLate>) =>
  moves.map(({ id, to }) => `${id} ${to.start_time}`);

describe("running late", () => {
  it("runs the plan under way on, and uses up free time before moving the next", () => {
    const result = late(
      [
        plan("ranch", "10:00", { end_time: "11:30" }),
        plan("lunch", "12:30", { end_time: "13:30" }),
      ],
      "11:10",
      30,
      { lunch: timing("11:50") },
    );
    expect(result.moves).toEqual([
      {
        id: "ranch",
        title: "ranch",
        from: {
          day: SAT,
          start_time: "10:00",
          end_time: "11:30",
          leave_at: null,
        },
        to: {
          day: SAT,
          start_time: "10:00",
          end_time: "12:00",
          leave_at: null,
        },
      },
      {
        id: "lunch",
        title: "lunch",
        from: {
          day: SAT,
          start_time: "12:30",
          end_time: "13:30",
          leave_at: null,
        },
        to: {
          day: SAT,
          start_time: "12:40",
          end_time: "13:40",
          leave_at: null,
        },
      },
    ]);
    expect(result.troubles).toEqual([]);
  });

  it("moves nothing when free time takes it all up", () => {
    const result = late(
      [
        plan("ranch", "10:00", { end_time: "11:30" }),
        plan("lunch", "12:30", { end_time: "13:30" }),
        plan("dinner", "19:00"),
      ],
      "11:10",
      15,
    );
    expect(result).toEqual({
      moves: [],
      troubles: [],
      tight: [],
      skip: null,
    });
  });

  it("stops as soon as the rest of the day fits again", () => {
    const result = late(
      [
        plan("ranch", "10:00", { end_time: "11:30" }),
        plan("lunch", "11:35", { end_time: "12:30" }),
        plan("dinner", "19:00"),
      ],
      "11:10",
      15,
    );
    expect(result.moves.map(({ id }) => id)).toEqual(["ranch", "lunch"]);
  });

  it("moves the next plan by all of it when nothing is under way", () => {
    expect(starts(late([plan("dinner", "19:00")], "17:00", 30))).toEqual([
      "dinner 19:30",
    ]);
  });

  it("never moves a booked plan, and says when they would get there", () => {
    const result = late(
      [
        plan("dinner", "19:00", { status: "booked", phone: "802 555 0100" }),
        plan("show", "21:00"),
      ],
      "18:30",
      30,
    );
    expect(result).toEqual({
      moves: [],
      tight: [],
      skip: null,
      troubles: [
        {
          why: "booked",
          id: "dinner",
          title: "dinner",
          at: "19:00",
          arrive: "19:30",
          goers: null,
          phone: "802 555 0100",
        },
      ],
    });
  });

  it("uses the time to spare on the way before calling a booking late", () => {
    const dinner = [plan("dinner", "19:00", { status: "booked" })];
    const known = { dinner: timing("18:30", null, 10) };
    expect(late(dinner, "18:30", 10, known).troubles).toEqual([]);
    expect(late(dinner, "18:30", 15, known).troubles).toMatchObject([
      { arrive: "19:05" },
    ]);
  });

  it("leaves out a walk rather than moving it on top of a booking", () => {
    const morning = [
      plan("walk", "09:40", { end_time: "10:20" }),
      plan("museum", "10:30", { status: "booked" }),
      plan("lunch", "13:00"),
    ];
    expect(late(morning, "09:30", 45)).toEqual({
      moves: [],
      troubles: [],
      tight: [],
      skip: {
        id: "walk",
        title: "walk",
        makes: { title: "museum", at: "10:30" },
      },
    });
    // Ten minutes late, the walk just begins later.
    expect(late(morning, "09:30", 10)).toMatchObject({ skip: null });
    // Late either way, but by ten minutes rather than fifty.
    expect(late(morning, "09:30", 60)).toMatchObject({
      moves: [],
      troubles: [{ id: "museum", arrive: "10:40" }],
      skip: { id: "walk", makes: null },
    });
  });

  it("keeps the walk when the train is gone without it, too", () => {
    const train = { category: "travel", travel_mode: "train" } as const;
    const result = late(
      [
        plan("walk", "09:40", { end_time: "10:20" }),
        plan("Train", "10:30", train),
      ],
      "09:30",
      60,
    );
    expect(result.skip).toBe(null);
    expect(starts(result)).toEqual(["walk 10:40"]);
  });

  it("leaves out only the last one before it, and moves the others", () => {
    const result = late(
      [
        plan("coffee", "09:40", { end_time: "10:00" }),
        plan("walk", "10:00", { end_time: "11:00" }),
        plan("museum", "11:00", { status: "booked" }),
      ],
      "09:30",
      30,
    );
    expect(result.skip?.id).toBe("walk");
    expect(starts(result)).toEqual(["coffee 10:10"]);
    expect(result.troubles).toEqual([]);
  });

  it("does not run a booked plan on when it is under way", () => {
    const result = late(
      [
        plan("lesson", "10:00", { end_time: "12:00", status: "booked" }),
        plan("lunch", "12:00", { end_time: "13:00" }),
      ],
      "11:00",
      15,
    );
    expect(starts(result)).toEqual(["lunch 12:15"]);
  });

  it("knows a shuttle with a set time will not wait", () => {
    const result = late(
      [
        plan("lunch", "12:30", { end_time: "13:30" }),
        plan("skiing", "14:00", { travel_mode: "shuttle", leave_at: "13:40" }),
        plan("drinks", "17:00"),
      ],
      "13:00",
      30,
      { skiing: timing("13:40", null, 5) },
    );
    expect(result.moves).toEqual([]);
    expect(result.troubles).toMatchObject([
      { why: "ride", id: "skiing", at: "13:40", arrive: "14:00" },
    ]);
  });

  it("knows a train that is a plan of its own will not wait, booked or not", () => {
    for (const status of ["planned", "booked"] as const) {
      const train = plan("Train home", "17:05", {
        category: "travel",
        travel_mode: "train",
        status,
      });
      expect(late([train], "16:00", 15)).toMatchObject({
        moves: [],
        troubles: [{ why: "timetable", at: "17:05", arrive: "17:20" }],
      });
    }
  });

  it("says how much is left to spare for a flight they still make", () => {
    const flight = plan("Flight home", "17:00", {
      category: "travel",
      travel_mode: "plane",
      status: "booked",
    });
    const result = late([flight], "14:00", 30, {
      [flight.id]: timing("14:10", null, 120),
    });
    expect(result.troubles).toEqual([]);
    expect(result.tight).toEqual([
      { id: flight.id, title: "Flight home", left: 90 },
    ]);
  });

  it("moves a leave time that was locked in along with a drive", () => {
    const result = late(
      [plan("dinner", "19:00", { leave_at: "18:30" })],
      "18:00",
      15,
      { dinner: timing("18:30") },
    );
    expect(result.moves[0].to).toEqual({
      day: SAT,
      start_time: "19:15",
      end_time: null,
      leave_at: "18:45",
    });
  });

  it("leaves a check-in alone, since later is fine, and carries on past it", () => {
    const result = late(
      [
        plan("lodge", "16:00", { category: "lodging", status: "booked" }),
        plan("dinner", "16:30"),
      ],
      "15:30",
      45,
    );
    expect(starts(result)).toEqual(["dinner 16:45"]);
    expect(result.troubles).toEqual([]);
  });

  it("says when a check-out would be missed, and still moves what follows", () => {
    const lodge = plan("lodge", "15:00", {
      category: "lodging",
      status: "booked",
      day: FRI,
      end_day: SAT,
      end_time: "11:00",
    });
    const result = late(
      [
        lodge,
        plan("breakfast", "10:00", { end_time: "10:45" }),
        plan("museum", "11:15"),
      ],
      "10:20",
      45,
    );
    expect(result.troubles).toMatchObject([
      { why: "check-out", at: "11:00", arrive: "11:30" },
    ]);
    expect(starts(result)).toEqual(["breakfast 10:00", "museum 11:30"]);
  });

  it("does not mind a check-out they have already left for the train", () => {
    const result = late(
      [
        plan("lodge", "15:00", {
          category: "lodging",
          day: FRI,
          end_day: SAT,
          end_time: "11:00",
        }),
        plan("Train", "08:00", {
          category: "travel",
          travel_mode: "train",
          end_time: "12:00",
        }),
        plan("lunch", "12:30"),
      ],
      "09:00",
      45,
    );
    expect(result.troubles).toEqual([]);
    expect(starts(result)).toEqual(["lunch 12:45"]);
  });

  it("does not mind it on the drive home either", () => {
    const lodge = plan("lodge", "15:00", {
      category: "lodging",
      day: FRI,
      end_day: SAT,
      end_time: "11:00",
    });
    const home = plan("Drive home", "09:00", {
      category: "travel",
      goes_to: "home",
      end_time: "13:00",
    });
    expect(stopsOf([lodge, home]).map(({ fixed }) => fixed)).not.toContain(
      "check-out",
    );
  });

  it("counts getting ready as the start of the next plan", () => {
    const result = late(
      [plan("skiing", "14:00", { end_time: "17:00" }), plan("dinner", "20:00")],
      "16:00",
      60,
      { dinner: timing("19:35", "17:30") },
    );
    expect(starts(result)).toEqual(["skiing 14:00", "dinner 20:30"]);
  });

  it("does not push a plan into the next day", () => {
    const result = late([plan("drinks", "23:30")], "23:00", 45);
    expect(result.moves).toEqual([]);
    expect(result.troubles).toMatchObject([{ why: "midnight", id: "drinks" }]);
  });

  it("keeps an end after midnight after midnight", () => {
    const party = plan("party", "22:00", { end_time: "01:00" });
    expect(late([party], "21:00", 30).moves[0].to).toMatchObject({
      start_time: "22:30",
      end_time: "01:30",
    });
    // Half past midnight, and last night's party is still on.
    const pizza = plan("pizza", "01:00", { day: "2027-03-07" });
    const next = runLate(
      stopsOf([party, pizza]),
      at("00:30", "2027-03-07"),
      30,
    );
    expect(next.moves.map(({ to }) => to)).toMatchObject([
      { day: SAT, start_time: "22:00", end_time: "01:30" },
      { day: "2027-03-07", start_time: "01:30" },
    ]);
  });

  it("leaves out maybes, skipped plans, plans that are done and plans with no time", () => {
    const result = late(
      [
        plan("maybe", "19:00", { status: "idea" }),
        plan("skipped", "19:00", { status: "skipped" }),
        plan("done", "19:00", { status: "done" }),
        plan("gloves", null),
        plan("tomorrow", "09:00", { day: "2027-03-07" }),
      ],
      "18:00",
      30,
    );
    expect(result).toEqual({
      moves: [],
      troubles: [],
      tight: [],
      skip: null,
    });
  });
});

describe("running late, two people", () => {
  const plans = [
    plan("skiing", "10:00", { end_time: "12:00" }),
    plan("massage", "10:30", { end_time: "12:00", status: "booked" }),
    plan("skating", "12:15", { end_time: "13:00" }),
    plan("coffee", "12:15", { end_time: "13:00" }),
    plan("lunch", "13:00", { end_time: "14:00" }),
  ];
  const stops = stopsOf(
    plans,
    {},
    {
      skiing: ["nora"],
      skating: ["nora"],
      massage: ["theo"],
      coffee: ["theo"],
    },
  );

  it("moves only what the one who is late goes to, up to what they share", () => {
    const result = runLate(stops, at("11:00"), 30, "nora");
    expect(starts(result)).toEqual([
      "skiing 10:00",
      "skating 12:30",
      "lunch 13:15",
    ]);
  });

  it("moves everyone's when both are late", () => {
    const result = runLate(stops, at("11:00"), 30);
    expect(starts(result)).toEqual([
      "skiing 10:00",
      "skating 12:30",
      "coffee 12:30",
      "lunch 13:15",
    ]);
  });

  it("asks who only on a day that splits", () => {
    expect(peopleApart(stops, at("11:00")).sort()).toEqual(["nora", "theo"]);
    expect(peopleApart(stops, at("13:30"))).toEqual([]);
  });
});

describe("a ride with no time to get in", () => {
  const VALLEY = { lat: 44.62, lon: -72.9 };
  const LODGE = { lat: 44.5, lon: -72.7 };
  const day = (ride: Partial<Activity> = {}, tour: Partial<Activity> = {}) =>
    lateStops(
      [
        plan("tour", "16:00", { end_time: "18:00", ...VALLEY, ...tour }),
        plan("ride", "18:15", {
          category: "travel",
          travel_mode: "ride",
          ...LODGE,
          ...ride,
        }),
        plan("dinner", "19:45", VALLEY),
      ],
      {
        timings: new Map([["dinner", timing("19:15")]]),
        drives: new Map([[legKey(pointKey(VALLEY), pointKey(LODGE)), 25]]),
        tripMode: "drive",
        goers: () => null,
      },
    );
  const moved = (stops: LateStop[], minutes: number) =>
    starts(runLate(stops, at("18:05"), minutes));

  it("takes as long as the road, so what comes after it moves too", () => {
    // Back at 6:40 as planned, with 35 minutes until they leave for dinner.
    expect(moved(day(), 60)).toEqual(["ride 19:15", "dinner 20:10"]);
    expect(moved(day(), 15)).toEqual(["ride 18:30"]);
  });

  it("goes by the time it gets in, or how long it takes, when that is said", () => {
    expect(moved(day({ end_time: "18:55" }), 60)).toEqual([
      "ride 19:15",
      "dinner 20:25",
    ]);
    expect(moved(day({ travel_minutes: 10 }), 60)).toEqual([
      "ride 19:15",
      "dinner 19:55",
    ]);
  });

  it("still sets off from a plan that is ticked off", () => {
    expect(moved(day({}, { status: "done" }), 60)).toEqual([
      "ride 19:15",
      "dinner 20:10",
    ]);
  });
});

describe("whether to offer it", () => {
  const stops = stopsOf(
    [
      plan("ranch", "10:00", { end_time: "11:30" }),
      plan("dinner", "19:00", { end_time: "20:30" }),
    ],
    { dinner: timing("18:35", "17:35") },
  );

  it("is there during a plan, and from getting ready for the next", () => {
    expect(canBeLate(stops, at("11:00"))).toBe(true);
    expect(canBeLate(stops, at("14:00"))).toBe(false);
    expect(canBeLate(stops, at("17:40"))).toBe(true);
  });

  it("goes once nothing is left to be late for", () => {
    expect(canBeLate(stops, at("19:30"))).toBe(false);
    expect(canBeLate(stops, at("09:30", FRI))).toBe(false);
  });
});
