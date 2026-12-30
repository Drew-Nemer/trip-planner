import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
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
  TRIP,
} from "./test-plans";
import {
  checkTrip,
  type TripCheckKind,
  type TripCheckOptions,
} from "./trip-check";
import { otherStay } from "./trip-problems";

const flight = (fields: Partial<Activity>) =>
  plan({
    title: "Flight",
    category: "travel",
    travel_mode: "plane",
    status: "booked",
    confirmation: "F-1",
    ...fields,
  });

const there = () =>
  flight({
    title: "Flight out",
    day: FRI,
    start_time: "09:00",
    end_time: "12:00",
  });
const back = () =>
  flight({
    title: "Flight home",
    day: MON,
    start_time: "15:00",
    end_time: "18:00",
  });

const found = (
  kind: TripCheckKind,
  plans: Activity[],
  options: TripCheckOptions = {},
) => checkTrip(TRIP, plans, options).filter((one) => one.kind === kind);

describe("times the wrong way round", () => {
  it("offers the afternoon that was meant", () => {
    const ski = plan({
      title: "Skiing",
      start_time: "13:00",
      end_time: "05:00",
    });
    expect(found("backwards", [ski])).toMatchObject([
      {
        weight: "fix",
        text: "Skiing starts at 1 PM and ends at 5 AM.",
        short: "Ends before it starts",
        fix: { words: "End at 5 PM", to: { end_time: "17:00" } },
      },
    ]);
  });

  it("opens the plan when it can't tell", () => {
    const ski = plan({
      title: "Skiing",
      start_time: "13:00",
      end_time: "11:00",
    });
    expect(found("backwards", [ski])[0].fix).toMatchObject({ do: "open" });
  });

  it("lets a late night and a night train be", () => {
    expect(
      found("backwards", [
        plan({
          title: "Drinks",
          category: "food",
          start_time: "21:00",
          end_time: "01:30",
        }),
        flight({
          title: "Night train",
          start_time: "20:00",
          end_time: "08:00",
        }),
        plan({
          title: "Sleep",
          category: "downtime",
          start_time: "22:00",
          end_time: "08:00",
        }),
        lodge(),
      ]),
    ).toEqual([]);
  });

  it("notices leaving after the start", () => {
    expect(found("backwards", [dinner({ leave_at: "19:20" })])).toMatchObject([
      { short: "Leaving after it starts", fix: { to: { leave_at: null } } },
    ]);
  });
});

describe("outside the trip's dates", () => {
  it("says how far out a plan is", () => {
    expect(
      found("outside", [
        skating({ day: "2027-03-10" }),
        dinner({ day: "2027-03-04" }),
      ]).map(({ short }) => short),
    ).toEqual(["The day before the trip starts", "2 days after the trip ends"]);
  });

  it("expects travel, errands and packing the day before", () => {
    const day = "2027-03-04";
    expect(
      found("outside", [
        flight({ day }),
        lodge({ title: "Airport hotel", day, end_day: FRI }),
        plan({ title: "Pack", category: "other", day }),
        plan({ title: "Pick up the skis", category: "other", day }),
      ]),
    ).toEqual([]);
  });

  it("notices a check-out after the trip ends", () => {
    expect(found("outside", [lodge({ end_day: "2027-03-09" })])).toMatchObject([
      {
        text: "Check-out from Pine Lodge is Tue, Mar 9, and the trip ends Mon, Mar 8.",
      },
    ]);
  });
});

describe("in another town", () => {
  const show = (fields: Partial<Activity> = {}) =>
    plan({ title: "Concert", ...PLACES.city, ...fields });

  it("says about how far it is from the stay", () => {
    const [one] = found("far", [lodge(), show()]);
    expect(one.short).toMatch(/^About \d+ miles from your stay$/);
    expect(one.short.length).toBeLessThanOrEqual(45);
    expect(one.weight).toBe("look");
  });

  it("is fine on a day with a journey, or with no stay to go by", () => {
    expect(
      found("far", [
        lodge(),
        show(),
        flight({ title: "Train", start_time: "08:00" }),
      ]),
    ).toEqual([]);
    expect(found("far", [show()])).toEqual([]);
    expect(found("far", [lodge({ lat: null, lon: null }), show()])).toEqual([]);
  });

  it("allows a stop on the way there", () => {
    const stop = show({ title: "Diner", day: FRI });
    expect(found("far", [lodge(), stop])).toEqual([]);
    expect(found("far", [lodge(), stop], { home: PLACES.home })).toEqual([]);
    const beyond = { ...stop, lat: 47.5, lon: -72.7 };
    expect(found("far", [lodge(), beyond], { home: PLACES.home })).toHaveLength(
      1,
    );
  });
});

describe("before arriving and after leaving", () => {
  it("notices a plan before they get there", () => {
    const early = skating({ day: FRI, start_time: "07:00", end_time: "08:00" });
    expect(found("before-arrival", [lodge(), there(), early])).toMatchObject([
      {
        on: early.id,
        weight: "fix",
        text: "Skating is at 7 AM, before Flight out gets in at 12 PM.",
      },
    ]);
  });

  it("notices a plan after they have left", () => {
    const late = dinner({ day: MON });
    expect(found("after-home", [lodge(), back(), late])).toMatchObject([
      { on: late.id, text: "Dinner is at 7 PM, after Flight home at 3 PM." },
    ]);
  });

  it("knows breakfast at home from breakfast at the lodge", () => {
    const early = { day: FRI, start_time: "07:00", end_time: "08:00" };
    const plans = [lodge(), there(), back()];
    expect(
      found("before-arrival", [
        ...plans,
        skating({ ...early, ...PLACES.city }),
      ]),
    ).toEqual([]);
    expect(
      found("before-arrival", [
        ...plans,
        skating({ ...early, lat: null, lon: null }),
      ]),
    ).toEqual([]);
  });

  it("does not take a day out by car for the way there or home", () => {
    const drive = (day: string, fields: Partial<Activity> = {}) =>
      plan({
        title: "Drive to the coast",
        category: "travel",
        travel_mode: "drive",
        day,
        start_time: "10:00",
        end_time: "12:30",
        ...fields,
      });
    const early = skating({ day: FRI, start_time: "08:00", end_time: "09:00" });
    const late = skating({ day: MON, start_time: "15:00" });
    const plans = [lodge(), early, late];
    const both = (...drives: Activity[]) => [
      ...found("before-arrival", [...plans, ...drives]),
      ...found("after-home", [...plans, ...drives], { home: PLACES.home }),
    ];
    expect(both(drive(FRI), drive(MON))).toEqual([]);
    // One that ends at the lodge is the way there, and one home the way home.
    const { lat, lon } = PLACES.home;
    expect(
      both(drive(FRI, { ...PLACES.lodge }), drive(MON, { lat, lon })),
    ).toMatchObject([{ on: early.id }, { on: late.id }]);
  });

  it("does not take a morning's drive for the way home", () => {
    const hop = plan({
      title: "Drive to the farm",
      category: "travel",
      day: MON,
      start_time: "09:00",
      end_time: "09:20",
    });
    expect(
      found("after-home", [
        lodge(),
        hop,
        skating({ day: MON, start_time: "10:00" }),
      ]),
    ).toEqual([]);
  });
});

describe("stays", () => {
  it("counts a night on the train as a night with a bed", () => {
    const night = flight({
      title: "Night train",
      day: FRI,
      start_time: "21:00",
      end_time: "07:00",
    });
    expect(found("no-stay", [night, lodge({ day: SAT })])).toEqual([]);
  });

  it("offers to add the first night with none", () => {
    const [one] = found("no-stay", [lodge({ end_day: SUN })]);
    expect(one).toMatchObject({
      short: "No stay for 1 night",
      fix: { do: "add", category: "lodging", day: SUN },
    });
  });

  it("notices two stays on one night, unless they are for different people", () => {
    const other = lodge({
      title: "The Annex",
      day: SAT,
      end_day: SUN,
      ...PLACES.rink,
    });
    const plans = [lodge({ location: "Hill Road" }), other];
    expect(found("two-stays", plans)).toMatchObject([
      { text: "Pine Lodge and The Annex both cover the night of Sat, Mar 6." },
    ]);
    expect(found("two-stays", plans, { apart: () => true })).toEqual([]);
    // Two rooms in one lodge.
    expect(found("two-stays", [lodge(), lodge()])).toEqual([]);
  });
});

describe("otherStay", () => {
  const annex = lodge({
    title: "The Annex",
    day: SUN,
    end_day: MON,
    ...PLACES.rink,
  });
  const together = () => false;

  it("finds the stay that new dates run into", () => {
    const first = lodge({ location: "Hill Road", end_day: SUN });
    expect(otherStay(first, [first, annex], together)).toBeNull();
    const longer = { ...first, end_day: MON };
    expect(otherStay(longer, [first, annex], together)?.title).toBe(
      "The Annex",
    );
  });

  it("leaves out a maybe, and one for somebody else", () => {
    const stay = lodge({ location: "Hill Road", end_day: MON });
    const maybe = { ...annex, status: "idea" as const };
    expect(otherStay(stay, [stay, maybe], together)).toBeNull();
    expect(otherStay(stay, [stay, annex], () => true)).toBeNull();
  });
});

describe("the way there and home", () => {
  it("asks how they get home after a flight out", () => {
    expect(found("no-way", [lodge(), there()])).toMatchObject([
      {
        day: MON,
        text: "How you get home is not on the plan yet.",
        fix: { do: "add", category: "travel", day: MON },
      },
    ]);
    expect(found("no-way", [lodge(), there(), back()])).toEqual([]);
  });

  it("asks nothing of a trip by car", () => {
    expect(found("no-way", [lodge(), skating()])).toEqual([]);
    expect(found("no-way", [lodge()], { tripMode: "train" })).toHaveLength(1);
  });

  it("lists the train nobody has booked, and not the subway", () => {
    const planned = { status: "planned", confirmation: null } as const;
    expect(
      found("not-booked", [
        flight({
          ...planned,
          title: "Train to the city",
          travel_mode: "train",
        }),
        flight({
          ...planned,
          title: "Subway to the museum",
          travel_mode: "train",
        }),
        flight({
          ...planned,
          title: "Ride to the bus stop",
          travel_mode: "ride",
        }),
        flight({
          ...planned,
          title: "Bus to town",
          start_time: "09:00",
          end_time: "09:20",
        }),
        flight({
          ...planned,
          title: "Drive to the airport",
          travel_mode: "drive",
        }),
        flight({ title: "Ferry", confirmation: null }),
      ]).map(({ text }) => text),
    ).toEqual(["Train to the city is on the plan and not marked booked."]);
  });
});

describe("a finding", () => {
  const everything = () =>
    checkTrip(TRIP, [
      lodge({ end_day: SUN, location: null }),
      there(),
      skating({ title: "Skating under the lights at the old village rink" }),
      dinner({ status: "booked" }),
      dinner({ title: "Dinner", start_time: "21:00", end_time: null }),
      plan({
        title: "Concert",
        entry: "Tickets",
        day: "2027-03-12",
        location: null,
      }),
      plan({ title: "Sleigh ride", start_time: "14:00", end_time: "02:00" }),
    ]);

  it("always has a few words that fit under a plan", () => {
    const findings = everything();
    expect(findings.length).toBeGreaterThan(8);
    for (const { short, text } of findings) {
      expect(short.length, short).toBeLessThanOrEqual(45);
      expect(text).toMatch(/\.$/);
    }
  });

  it("has a key of its own that stays the same", () => {
    const findings = everything();
    const keys = findings.map(({ key }) => key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const key of keys) expect(key.length).toBeLessThanOrEqual(200);
  });

  it("asks again when the plan is on another day", () => {
    const one = skating();
    const two = dinner();
    const [before] = found("clash", [one, two]);
    const [after] = found("clash", [
      { ...one, day: SUN },
      { ...two, day: SUN },
    ]);
    expect(before.key).not.toBe(after.key);
    expect(found("clash", [{ ...two, start_time: "18:00" }, one])[0].key).toBe(
      before.key,
    );
  });
});
