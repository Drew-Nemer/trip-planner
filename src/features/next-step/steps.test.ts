import { describe, expect, it } from "vitest";
import { readDraft } from "@/features/add-plan/draft";
import { plan, TRIP } from "@/features/itinerary/test-plans";
import { isTelling } from "@/features/telling/by-rules";
import { eachDay } from "@/lib/dates";
import { type NextStep, type StepPlace, stepsOf } from "./steps";

const FRI = "2027-03-05";
const SAT = "2027-03-06";
const SUN = "2027-03-07";
const MON = "2027-03-08";

const steps = (
  plans: Parameters<typeof plan>[0][] = [],
  {
    trip = TRIP,
    places = [] as StepPlace[],
    today = null as string | null,
  } = {},
) => stepsOf({ trip, places, today, plans: plans.map(plan) });
const ids = (found: NextStep[]) => found.map(({ id }) => id);

const COACH = { title: "Coach to town", category: "travel", day: FRI } as const;
const LODGE = {
  title: "Pine Lodge",
  category: "lodging",
  day: FRI,
  end_day: MON,
} as const;
const HOME = { title: "Coach home", category: "travel", day: MON } as const;
const DINNER = { title: "Dinner", category: "food", day: SAT } as const;

describe("the order of a new trip", () => {
  it("is the way there, a bed, the way home, and then what they do", () => {
    expect(ids(steps())).toEqual(["there", `stay ${FRI}`, "home", "do"]);
  });

  it("leaves out what is on the trip, whatever came first", () => {
    expect(ids(steps([DINNER]))).toEqual(["there", `stay ${FRI}`, "home"]);
    expect(ids(steps([COACH]))).toEqual([`stay ${FRI}`, "home", "do"]);
    expect(ids(steps([COACH, LODGE]))).toEqual(["home", "do"]);
    expect(steps([COACH, LODGE, HOME, DINNER])).toEqual([]);
  });

  it("asks for no bed on a day out, and for the way there and back", () => {
    const trip = { start_date: FRI, end_date: FRI };
    expect(ids(steps([], { trip }))).toEqual(["there", "home", "do"]);
    expect(ids(steps([COACH], { trip }))).toEqual(["home", "do"]);
    expect(ids(steps([COACH, { ...HOME, day: FRI }], { trip }))).toEqual([
      "do",
    ]);
  });

  it("goes through every place of a longer trip", () => {
    const places = [
      { name: "Eastport, Maine", from: FRI, to: SAT },
      { name: "Lakeside", from: SUN, to: MON },
    ];
    const found = steps([COACH], { places });
    expect(ids(found)).toEqual([
      `stay ${FRI}`,
      `between ${SUN}`,
      `stay ${SUN}`,
      "home",
      "do",
    ]);
    expect(found.map(({ asks }) => asks.title)).toEqual([
      "Where are you staying in Eastport?",
      "How do you get to Lakeside?",
      "Where are you staying in Lakeside?",
      "How are you getting home?",
      "What do you want to do?",
    ]);
    expect(found[0].start.stayUntil).toBe(SUN);
  });

  it("asks about the one night that has no bed", () => {
    const [stay] = steps([COACH, { ...LODGE, end_day: SUN }]);
    expect(stay).toMatchObject({
      id: `stay ${SUN}`,
      asks: { title: "Where do you sleep on Sunday?" },
      start: { day: SUN, stayUntil: MON },
    });
  });

  it("asks about each night without a bed when they are apart", () => {
    const found = steps([COACH, { ...LODGE, day: SAT, end_day: SUN }, HOME]);
    expect(
      found
        .filter(({ kind }) => kind === "stay")
        .map(({ start }) => [start.day, start.stayUntil]),
    ).toEqual([
      [FRI, SAT],
      [SUN, MON],
    ]);
  });

  it("takes a maybe for an answer, and nothing that was skipped", () => {
    expect(ids(steps([{ ...COACH, status: "idea" }]))).not.toContain("there");
    expect(ids(steps([{ ...COACH, status: "skipped" }]))).toContain("there");
    expect(ids(steps([{ ...DINNER, on_shelf: true }]))).not.toContain("do");
  });

  it("knows a journey from a ride to the slopes or back to the hotel", () => {
    const rides = [
      { title: "Shuttle to the slopes", category: "travel", day: MON },
      { title: "Back to the lodge", category: "travel", day: MON },
      { title: "Drive back to the lodge", category: "travel", day: MON },
      { title: "Subway downtown", category: "travel", day: MON },
    ] as const;
    expect(ids(steps([COACH, LODGE, DINNER, ...rides]))).toEqual(["home"]);
    expect(
      steps([
        COACH,
        LODGE,
        DINNER,
        { title: "Shuttle to the airport", category: "travel", day: MON },
      ]),
    ).toEqual([]);
  });

  it("does not take getting ready or waking up for something to do", () => {
    expect(
      ids(steps([COACH, LODGE, HOME, { title: "Wake up", category: "other" }])),
    ).toEqual(["do"]);
  });

  it("asks nothing about a day that has passed", () => {
    expect(ids(steps([], { today: SAT }))).toEqual(["home", "do"]);
  });

  it("asks for the way home as they came", () => {
    const [home] = steps([
      { title: "Drive up", category: "travel", day: FRI },
      LODGE,
      DINNER,
    ]);
    expect(home.asks.example).toBe("Drive home Monday at 2pm");
  });
});

describe("the examples", () => {
  // Someone who says exactly what is shown must get what it promises.
  const WEEKS = { start_date: "2027-03-05", end_date: "2027-03-21" };
  it.each([
    ["a weekend", TRIP],
    ["two weeks", WEEKS],
  ])("are read as what they say, on %s", (_, trip) => {
    const days = eachDay(trip.start_date, trip.end_date);
    for (const { kind, asks, start } of steps([], { trip })) {
      const around = { days, near: SAT, today: null };
      // One plain plan is in with one tap, without "Is this right?".
      expect([asks.example, isTelling(asks.example, "plan", around)]).toEqual([
        asks.example,
        false,
      ]);
      const draft = readDraft(asks.example, {}, around);
      const last = trip.end_date;
      const read = { kind: draft.kind, day: draft.day, when: draft.when };
      if (kind === "there")
        expect(read).toEqual({ kind: "travel", day: FRI, when: { at: 540 } });
      if (kind === "home")
        expect(read).toEqual({ kind: "travel", day: last, when: { at: 840 } });
      if (kind === "do")
        expect(read).toEqual({ kind: "meal", day: FRI, when: { at: 1140 } });
      if (kind === "stay")
        expect({ ...read, until: draft.until, name: draft.title }).toEqual({
          kind: "stay",
          day: FRI,
          when: null,
          until: last,
          name: "Pine Lodge",
        });
      expect(start.asks).toBe(asks);
    }
  });
});
