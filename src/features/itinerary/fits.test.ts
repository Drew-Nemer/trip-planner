import { describe, expect, it } from "vitest";
import type { Activity } from "@/lib/database.types";
import { dayContext } from "./day-problems";
import {
  freeStretches,
  goesHome,
  nearestFit,
  outAndAbout,
  placesFor,
  sayFree,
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

describe("nearestFit around a ride", () => {
  const tour = plan({
    title: "Snow tour",
    status: "booked",
    start_time: "17:00",
    end_time: "18:00",
    ...PLACES.summit,
  });
  const back = plan({
    title: "Taxi to the lodge",
    category: "travel",
    start_time: "18:15",
    end_time: "18:55",
    ...PLACES.lodge,
  });
  const pub = dinner({
    title: "Dinner at a pub",
    start_time: "18:30",
    end_time: null,
    lat: null,
    lon: null,
  });
  const favorite = dinner({
    title: "Dinner at The Pier",
    start_time: "19:45",
    end_time: null,
    lat: null,
    lon: null,
  });

  it("never puts the ride back before what it brings them back from", () => {
    expect(move(back, [tour, pub, favorite])).toBeNull();
  });

  it("moves dinner to after the ride where there is room", () => {
    expect(move(pub, [tour, back])).toMatchObject({ start_time: "19:00" });
    expect(move(pub, [tour, back, favorite])).toBeNull();
  });

  it("still moves a ride where the order stays the same", () => {
    const early = { ...back, start_time: "17:45", end_time: "18:25" };
    expect(move(early, [tour])).toMatchObject({ start_time: "18:00" });
  });

  it("keeps a plan on its side of the ride there and the ride back", () => {
    const show = plan({
      title: "Show",
      status: "booked",
      start_time: "17:30",
      end_time: "18:10",
    });
    // Free from 7 PM, but by then the ride back from it has left.
    const at = move({ ...tour, status: "planned" }, [show, back]);
    expect(at?.start_time && at.start_time < "17:00").toBe(true);

    const there = plan({
      title: "Taxi to dinner",
      category: "travel",
      start_time: "18:30",
      end_time: "18:50",
      ...PLACES.rink,
    });
    const later = plan({
      title: "Fireworks",
      status: "booked",
      start_time: "19:30",
      end_time: "22:00",
    });
    expect(move(dinner(), [there, later])).toBeNull();
  });
});

describe("outAndAbout", () => {
  it("runs from arriving to leaving for home", () => {
    const plans = [drivingUp(), drivingHome()];
    expect(outAndAbout(FRI, TRIP, plans)).toEqual({ from: 900, to: 1320 });
    expect(outAndAbout(SAT, TRIP, plans)).toEqual({ from: 480, to: 1320 });
    expect(outAndAbout(MON, TRIP, plans)).toEqual({ from: 480, to: 780 });
  });

  it("counts a journey that names only a part of the day", () => {
    const loose = { start_time: null, end_time: null, leave_at: null };
    const coach = { ...loose, place_at: 540, end_time: "14:40" };
    const there = { ...drivingUp(), ...coach };
    const home = { ...drivingHome(), ...loose, place_at: 750 };
    expect(outAndAbout(FRI, TRIP, [there, home]).from).toBe(880);
    expect(outAndAbout(MON, TRIP, [there, home]).to).toBe(750);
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
    freeStretches(SAT, plans, TRIP, dayContext(plans)).map(sayFree);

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

  it("only calls a day free all day when nothing else is in it", () => {
    const up = plan({ title: "Wake up", start_time: "07:00" });
    const breakfast = plan({
      title: "Breakfast",
      category: "food",
      start_time: "07:00",
      end_time: "08:00",
    });
    expect(free([up])).toEqual(["all day"]);
    expect(free([up, breakfast])).toEqual(["from 8 AM"]);
  });

  it("counts a plan for a part of the day as about that part", () => {
    const loose = (title: string, place_at: number, end_time?: string) =>
      plan({ title, start_time: null, end_time: end_time ?? null, place_at });
    expect(free([loose("Skiing", 540), dinner()])).toEqual([
      "about 11:30 AM to 7 PM",
    ]);
    expect(free([loose("Spa", 900), loose("Games", 1230)])).toEqual([
      "8 AM to about 3 PM",
      "about 5:30 PM to about 8:30 PM",
    ]);
    // It does say when it is over.
    expect(free([loose("Coach", 540, "14:40")])).toEqual(["from 2:40 PM"]);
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

  it("keeps clear of a plan for a part of the day", () => {
    const loose = (title: string, place_at: number) =>
      plan({ title, day: SUN, start_time: null, end_time: null, place_at });
    const breakfast = plan({
      title: "Breakfast",
      category: "food",
      day: SUN,
      start_time: "07:00",
      end_time: "08:00",
    });
    const sunday = (...plans: Activity[]) =>
      places(wish(), [lodge(), breakfast, ...plans]).find(
        ({ day }) => day === SUN,
      );
    expect(sunday(loose("Riding", 780))).toMatchObject({
      start_time: "10:00",
      words: "Free from 8 AM to about 1 PM",
    });
    expect(sunday(loose("Riding", 540))).toMatchObject({
      start_time: "11:30",
      words: "Free from about 11:30 AM",
    });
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
