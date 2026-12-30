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
import type { Activity } from "@/lib/database.types";
import { backFrom, basesOn, fillPlaces, type Ground } from "./base";
import { legKey, origins, planTimings, pointKey } from "./timing";
import {
  dayEnds,
  drivesBack,
  type Known,
  rightAfter,
  wayBack,
  wayBetween,
  wayToBed,
} from "./ways";

const HOME = { home: "1 Elm Row, Midtown", point: PLACES.home };
const DAYS = [FRI, SAT, SUN, MON];
const ground = (plans: Activity[], more: Partial<Ground> = {}): Ground => ({
  plans,
  days: DAYS,
  home: HOME,
  townOn: () => undefined,
  ...more,
});
const known: Known = {
  drives: new Map([[legKey(pointKey(PLACES.lodge), pointKey(PLACES.rink)), 9]]),
  meters: new Map([
    [legKey(pointKey(PLACES.lodge), pointKey(PLACES.rink)), 4828],
  ]),
  timings: new Map(),
  tripMode: "drive",
};

const oldInn = (fields: Partial<Activity> = {}) =>
  lodge({
    title: "Old Inn",
    location: "2 Old Road, Westford",
    end_day: SUN,
    ...fields,
  });
const newInn = (fields: Partial<Activity> = {}) =>
  lodge({
    title: "New Inn",
    location: "3 New Road, Eastford",
    day: SUN,
    start_time: "16:00",
    ...PLACES.summit,
    ...fields,
  });
const names = (plans: Activity[], day: string) => {
  const { start, end } = basesOn(ground(plans), day);
  return [start?.name ?? null, end?.name ?? null];
};

describe("where a day starts and ends", () => {
  it("leaves from home, sleeps at the stay and goes home again", () => {
    const plans = [lodge()];
    expect(names(plans, FRI)).toEqual(["home", "Pine Lodge"]);
    expect(names(plans, SAT)).toEqual(["Pine Lodge", "Pine Lodge"]);
    expect(names(plans, MON)).toEqual(["Pine Lodge", "home"]);
  });

  it("starts at the old stay and ends at the new one on the day it changes", () => {
    expect(names([oldInn(), newInn()], SUN)).toEqual(["Old Inn", "New Inn"]);
  });

  it("leaves a night without a stay open", () => {
    expect(names([lodge({ end_day: SAT })], SUN)).toEqual([null, null]);
  });

  it("does not sleep at a maybe, a skipped stay or an idea", () => {
    for (const fields of [
      { status: "idea" as const },
      { status: "skipped" as const },
      { on_shelf: true },
    ]) {
      expect(names([lodge(fields)], SAT)).toEqual([null, null]);
    }
  });

  it("says nothing of home until there is one", () => {
    const { start } = basesOn(ground([lodge()], { home: null }), FRI);
    expect(start).toBeNull();
  });
});

describe("the ways of a day", () => {
  it("goes from the stay to the first plan and back from the last", () => {
    const lunch = plan({
      title: "Lunch",
      start_time: "12:00",
      location: "Summit House, Westford",
      ...PLACES.summit,
    });
    const last = dinner({ location: "5 Rink Road, Westford" });
    const day = dayEnds(ground([lodge(), lunch, last]), SAT, known);
    expect(day.first).toMatchObject({ planId: lunch.id, guess: true });
    expect(day.last).toMatchObject({
      planId: last.id,
      minutes: 9,
      guess: false,
      mode: "drive",
    });
    expect(day.last?.far?.miles).toBeCloseTo(3, 1);
  });

  it("starts Directions to the stay at that day's last plan", () => {
    const stay = lodge({ location: "1 Pine Way, Westford" });
    const train = plan({
      title: "Train",
      category: "travel",
      travel_mode: "train",
      day: FRI,
      start_time: "09:00",
      end_time: "14:00",
      location: "Grand Station, Big City",
      arrives_at: "Westford Station, Westford",
      ...PLACES.city,
    });
    const out = dinner({ location: "5 Rink Road, Westford" });
    const all = ground([stay, train, out]);
    const from = (day: string) =>
      new URL(wayToBed(all, day, known)?.directions ?? "").searchParams.get(
        "origin",
      );
    expect(from(SAT)).toBe("5 Rink Road, Westford");
    // Checked in on the first night, so there is no way left to go.
    expect(wayToBed(all, FRI, known)).toBeNull();
    // Without a time to check in it is where the train got them to.
    const late = ground([{ ...stay, start_time: null }, train]);
    const way = wayBack(train, late, known);
    expect(new URL(way?.directions ?? "").searchParams.get("origin")).toBe(
      "Westford Station, Westford",
    );
    expect(way?.minutes).toBeNull();
  });

  it("lets the map pick when a walk is too far to time", () => {
    const zoo = plan({
      title: "Zoo",
      start_time: "15:00",
      location: "Zoo, Far City",
      ...PLACES.city,
    });
    const walking: Known = { ...known, tripMode: "walk" };
    const mode = (one: Activity) =>
      new URL(
        wayBack(one, ground([lodge(), one]), walking)?.directions ?? "",
      ).searchParams.get("travelmode");
    expect(mode(zoo)).toBeNull();
    expect(mode(skating({ location: "5 Rink Road, Westford" }))).toBe(
      "walking",
    );
  });

  it("does not say the way back twice", () => {
    const out = skating();
    const back = plan({
      title: "Back to Pine Lodge",
      category: "travel",
      goes_to: "stay",
    });
    const all = ground([lodge(), out, back]);
    expect(dayEnds(all, SAT, known).last).toBeNull();
    expect(wayBack(out, all, known)).toBeNull();
    expect(wayToBed(all, SAT, known)?.planId).toBe(out.id);
  });

  it("leaves a way back to the person whose it is", () => {
    const skiing = skating({ goers: ["a"] });
    const spa = dinner({ goers: ["b"], ...PLACES.summit });
    const back = plan({
      title: "Back to Pine Lodge",
      category: "travel",
      goes_to: "stay",
      place_at: 23 * 60,
      goers: ["b"],
    });
    const all = ground([lodge(), skiing, spa, back], {
      apart: (one, other) => one.goers?.[0] !== other.goers?.[0],
    });
    expect(wayBack(skiing, all, known)?.minutes).toBe(9);
    expect(wayBack(spa, all, known)).toBeNull();
  });

  it("has no way to a plan that is at the stay", () => {
    const breakfast = plan({
      title: "Breakfast",
      start_time: "09:00",
      ...PLACES.lodge,
    });
    const day = dayEnds(ground([lodge(), breakfast]), SAT, known);
    expect([day.first, day.last]).toEqual([null, null]);
  });

  it("measures the way back only once, and not where the way there is", () => {
    const stay = lodge();
    const out = skating({ location: "5 Rink Road, Westford" });
    expect(
      drivesBack(ground([stay, out], { home: null }), "drive"),
    ).toHaveLength(1);
    expect(drivesBack(ground([stay, out], { home: null }), "walk")).toEqual([]);
  });
});

describe("from one plan to another", () => {
  it("is as long as the road, and knows when it is guessing", () => {
    const all = ground([lodge(), skating(), dinner()]);
    const way = wayBetween(lodge(), dinner(), all, known);
    expect(way).toMatchObject({ mode: "drive", minutes: 9, guess: false });
    expect(way?.far?.miles).toBeCloseTo(3, 1);
    const hike = plan({ title: "Hike", ...PLACES.summit });
    const up = wayBetween(dinner(), hike, all, known);
    expect(up).toMatchObject({ guess: true, far: { guess: true } });
  });

  it("is nothing without a place, or at the same one", () => {
    const all = ground([]);
    const somewhere = plan({ title: "Somewhere" });
    expect(wayBetween(lodge(), somewhere, all, known)).toBeNull();
    expect(wayBetween(somewhere, lodge(), all, known)).toBeNull();
    expect(wayBetween(lodge(), lodge(), all, known)).toBeNull();
  });
});

describe("back from a plan", () => {
  const name = (plans: Activity[], one: Activity) =>
    backFrom(ground([...plans, one]), one)?.name;
  const at = (day: string, start_time: string) =>
    plan({ title: "Museum", day, start_time });

  it("is the old stay until the new one lets them in", () => {
    const stays = [oldInn(), newInn()];
    expect(name(stays, at(SUN, "10:00"))).toBe("Old Inn");
    expect(name(stays, at(SUN, "17:00"))).toBe("New Inn");
  });

  it("is home once they have checked out for the last time", () => {
    expect(name([lodge()], at(MON, "09:00"))).toBe("Pine Lodge");
    expect(name([lodge()], at(MON, "13:00"))).toBe("home");
  });

  it("is nowhere after that while nobody knows where home is", () => {
    const back = (one: Activity) =>
      backFrom(ground([lodge(), one], { home: null }), one)?.name;
    expect(back(at(MON, "09:00"))).toBe("Pine Lodge");
    expect(back(at(MON, "13:00"))).toBeUndefined();
  });

  it("does not follow the ride home on the last day", () => {
    const ride = (day: string, fields: Partial<Activity> = {}) =>
      plan({
        title: "Coach",
        category: "travel",
        travel_mode: "bus",
        day,
        place_at: 540,
        ...PLACES.rink,
        ...fields,
      });
    const way = (one: Activity) =>
      wayBack(one, ground([lodge(), one], { home: null }), known);
    expect(way(ride(SAT))?.to.name).toBe("Pine Lodge");
    expect(way(ride(MON))).toBeNull();
    expect(way(ride(MON, { end_time: "14:40" }))).toBeNull();
  });

  it("stands after the plan and before what starts as it ends", () => {
    expect(rightAfter(skating())).toBe(19 * 60 + 29);
    expect(rightAfter(at(SAT, "10:00"))).toBe(600);
    expect(rightAfter(plan({ title: "Lunch" }))).toBeNull();
  });
});

describe("a plan at the stay or at home", () => {
  const nap = (fields: Partial<Activity>) =>
    plan({ title: "Nap", goes_to: "stay", location: null, ...fields });
  const placeOf = (plans: Activity[], one: Activity) =>
    fillPlaces([...plans, one], HOME).at(-1);

  it("has the address the stay has now", () => {
    expect(placeOf([oldInn()], nap({}))).toMatchObject({
      location: "2 Old Road, Westford",
      ...PLACES.lodge,
    });
    expect(
      placeOf([oldInn({ location: "9 Other St" })], nap({})),
    ).toMatchObject({ location: "9 Other St" });
  });

  it("follows the stay of its own night", () => {
    const stays = [oldInn(), newInn()];
    const where = (start_time: string) =>
      placeOf(stays, nap({ day: SUN, start_time }))?.location;
    expect(where("10:00")).toBe("2 Old Road, Westford");
    expect(where("20:00")).toBe("3 New Road, Eastford");
  });

  it("is at home when it says so", () => {
    expect(placeOf([], nap({ goes_to: "home" }))).toMatchObject({
      location: HOME.home,
      ...PLACES.home,
    });
  });

  it("has no place while there is no stay", () => {
    expect(placeOf([], nap({}))).toMatchObject({ location: null, lat: null });
  });
});

describe("what a journey starts from", () => {
  const back = plan({
    title: "Back to Pine Lodge",
    category: "travel",
    goes_to: "stay",
    place_at: 13 * 60,
    ...PLACES.lodge,
  });
  const lunch = plan({
    title: "Lunch",
    start_time: "12:00",
    end_time: "13:00",
    ...PLACES.summit,
  });

  it("is the stay after a way back with no time", () => {
    const out = skating({ start_time: "14:30" });
    expect(origins([lodge(), lunch, back, out]).get(out.id)?.id).toBe(back.id);
    expect(
      planTimings(
        [lodge(), lunch, back, out],
        new Map(known.drives),
        0,
        new Map(),
      ).get(out.id),
    ).toMatchObject({ travelMinutes: 9, from: "Pine Lodge" });
  });

  it("is called by the stay for whatever happens there", () => {
    const from = (before: Activity) => {
      const out = skating();
      return planTimings(
        [lodge(), before, out],
        new Map(known.drives),
        0,
        new Map(),
      ).get(out.id)?.from;
    };
    const ride = plan({
      title: "Ride back to the lodge",
      category: "travel",
      travel_mode: "drive",
      start_time: "16:15",
      ...PLACES.lodge,
    });
    expect(from(ride)).toBe("Pine Lodge");
    expect(
      from(plan({ title: "Nap", start_time: "16:00", ...PLACES.lodge })),
    ).toBe("Pine Lodge");
    expect(
      from(
        plan({
          title: "Nap",
          start_time: "16:00",
          goes_to: "stay",
          ...PLACES.lodge,
        }),
      ),
    ).toBe("Pine Lodge");
  });

  it("is never the station a train left from, once it says where it arrives", () => {
    const train = plan({
      title: "Train",
      category: "travel",
      travel_mode: "train",
      start_time: "10:00",
      end_time: "14:00",
      arrives_at: "Westford Station",
      ...PLACES.city,
    });
    const next = skating({ start_time: "15:00", end_time: "16:00" });
    expect(origins([train, next]).has(next.id)).toBe(false);
    const later = dinner({ start_time: "18:00", ...PLACES.summit });
    expect(origins([train, next, later]).get(later.id)?.id).toBe(next.id);
  });
});
