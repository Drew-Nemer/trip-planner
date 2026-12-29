import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { dayContext } from "./day-problems";
import {
  freeStretches,
  goesHome,
  nearestFit,
  outAndAbout,
  placesFor,
  sayStretch,
} from "./fits";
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

const drivingUp = () =>
  plan({
    title: "Drive up",
    category: "travel",
    day: FRI,
    start_time: "10:00",
    end_time: "15:00",
  });
const drivingHome = () =>
  plan({
    title: "Drive home",
    category: "travel",
    day: MON,
    start_time: "13:00",
    end_time: "18:00",
  });

const move = (one: Activity, others: Activity[]) =>
  nearestFit(one, [one, ...others], TRIP, dayContext([one, ...others]));

describe("nearestFit", () => {
  it("prefers later when both ways are as near", () => {
    const museum = plan({
      title: "Museum",
      start_time: "13:00",
      end_time: "14:00",
    });
    const tour = plan({
      title: "Tour",
      start_time: "13:00",
      end_time: "14:00",
    });
    expect(move(museum, [tour])).toMatchObject({
      start_time: "14:00",
      end_time: "15:00",
    });
  });

  it("keeps a meal a meal", () => {
    // The next free time is 11 PM, which is no dinner.
    const show = plan({
      title: "Concert",
      start_time: "17:00",
      end_time: "23:00",
    });
    expect(move(dinner(), [show])).toBeNull();
  });

  it("stays clear of the drive home", () => {
    const shop = plan({
      title: "Farm shop",
      day: MON,
      start_time: "11:30",
      end_time: "12:30",
    });
    const brunch = plan({
      title: "Brunch",
      category: "food",
      day: MON,
      status: "booked",
      start_time: "11:30",
      end_time: "12:45",
    });
    expect(move(shop, [brunch, drivingHome()])).toMatchObject({
      start_time: "10:30",
    });
  });

  it("carries the leave time along", () => {
    const table = dinner({ leave_at: "18:40" });
    expect(move(table, [skating()])).toMatchObject({
      start_time: "20:00",
      leave_at: "19:40",
    });
  });
});

describe("outAndAbout", () => {
  it("runs from arriving to leaving for home", () => {
    const plans = [drivingUp(), drivingHome()];
    expect(outAndAbout(FRI, TRIP, plans)).toEqual({ from: 900, to: 1320 });
    expect(outAndAbout(SAT, TRIP, plans)).toEqual({ from: 480, to: 1320 });
    expect(outAndAbout(MON, TRIP, plans)).toEqual({ from: 480, to: 780 });
  });

  it("goes by when they get up and go to bed", () => {
    const plans = [
      plan({ title: "Wake up", category: "other", start_time: "09:30" }),
      plan({ title: "Lights out", category: "other", start_time: "21:00" }),
      plan({ title: "Nap", category: "downtime", start_time: "14:00" }),
    ];
    expect(outAndAbout(SAT, TRIP, plans)).toEqual({ from: 570, to: 1260 });
  });
});

describe("freeStretches", () => {
  const free = (plans: Activity[]) =>
    freeStretches(SAT, plans, TRIP, dayContext(plans)).map(sayStretch);

  it("names the parts of a day with nothing in them", () => {
    expect(
      free([
        plan({ title: "Skiing", start_time: "09:00", end_time: "13:00" }),
        dinner(),
      ]),
    ).toEqual(["1 PM to 7 PM"]);
    expect(
      free([skating(), dinner({ start_time: "19:30", end_time: null })]),
    ).toEqual(["8 AM to 5:30 PM"]);
    expect(
      free([plan({ title: "Skiing", start_time: "08:00", end_time: "15:00" })]),
    ).toEqual(["from 3 PM"]);
  });

  it("leaves out the maybes", () => {
    expect(free([skating({ status: "idea" })])).toEqual(["all day"]);
  });
});

describe("placesFor", () => {
  const wish = (fields: Partial<Activity> = {}) =>
    plan({ title: "Museum", status: "idea", day: FRI, ...fields });
  const places = (
    idea: Activity,
    plans: Activity[],
    now?: { day: string; minute: number },
  ) => placesFor(idea, plans, TRIP, dayContext(plans), now);

  it("gives an empty day no time, only a place in it", () => {
    const [best] = places(wish(), [
      lodge(),
      drivingUp(),
      drivingHome(),
      skating({ day: SUN }),
    ]);
    expect(best).toEqual({
      day: SAT,
      start_time: null,
      place_at: 600,
      minutes: 120,
      words: "Nothing planned yet",
    });
  });

  it("finds the first hour that suits the kind of plan", () => {
    const plans = [
      lodge(),
      plan({ title: "Skiing", start_time: "09:00", end_time: "13:00" }),
      dinner(),
    ];
    const saturday = (idea: Activity) =>
      places(idea, plans).find(({ day }) => day === SAT);
    expect(saturday(wish())).toEqual({
      day: SAT,
      start_time: "13:00",
      place_at: null,
      minutes: 120,
      words: "Free from 1 PM to 7 PM",
    });
    expect(
      saturday(wish({ title: "Hot chocolate", category: "food" })),
    ).toMatchObject({ start_time: "13:00", minutes: 75 });
  });

  it("puts a day that takes them nearby first", () => {
    const plans = [
      lodge(),
      plan({ title: "Village walk", start_time: "10:00", end_time: "11:00" }),
      plan({
        title: "Gallery",
        day: SUN,
        start_time: "10:00",
        end_time: "11:00",
        ...PLACES.summit,
      }),
    ];
    // Both days end at the lodge; only Sunday goes up to the summit.
    expect(
      places(
        wish({ title: "Lookout", category: "photo", ...PLACES.summit }),
        plans,
      )[0].day,
    ).toBe(SUN);
  });

  it("waits until they have left the room on the day of a check-out", () => {
    const plans = [
      lodge({ end_day: SUN, end_time: "11:00" }),
      plan({ title: "Drive on", day: SUN, start_time: "16:00" }),
    ];
    const sunday = (idea: Activity) =>
      places(idea, plans).find(({ day }) => day === SUN);
    expect(sunday(wish())).toMatchObject({
      start_time: "11:00",
      words: "Free from 11 AM to 4 PM",
    });
    // Breakfast is over well before that.
    expect(
      sunday(wish({ title: "Breakfast at the inn", category: "food" }))
        ?.start_time,
    ).toBe("08:00");
  });

  it("leaves out days that are full or behind them", () => {
    const plans = [
      lodge(),
      plan({ title: "Skiing", start_time: "09:00", end_time: "17:00" }),
    ];
    const days = (now?: { day: string; minute: number }) =>
      places(wish(), plans, now).map(({ day }) => day);
    expect(days()).not.toContain(SAT);
    expect(days({ day: SUN, minute: 9 * 60 })).toEqual([SUN, MON]);
    expect(days({ day: SUN, minute: 18 * 60 })).toEqual([MON]);
  });
});

describe("goesHome", () => {
  it.each([
    ["Drive home", true],
    ["Flight home", true],
    ["Leave home", false],
    ["Train to the city", false],
  ])("%s", (title, expected) => {
    expect(goesHome({ title, category: "travel" })).toBe(expected);
  });
});
