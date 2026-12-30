import { describe, expect, it } from "vitest";
import {
  clockAt,
  clockWords,
  darkAt,
  darkness,
  momentNow,
  paceOf,
  placedAt,
  routeOf,
  whereAt,
} from "./journey";
import { onWorld } from "./project";
import {
  DAY,
  daysFrom,
  GARDEN,
  HOTEL,
  hotel,
  MARKET,
  NEXT,
  plan,
} from "./sample";
import { joinDays } from "./track";

const SUN = { rise: 5 * 60, set: 21 * 60 };
const breakfast = plan("breakfast", {
  category: "food",
  day: NEXT,
  start_time: "08:00:00",
  end_time: "09:00:00",
  ...MARKET,
});
const garden = plan("garden", {
  day: NEXT,
  start_time: "10:00:00",
  end_time: "11:00:00",
  ...GARDEN,
});
const dinner = plan("dinner", { start_time: "19:00:00", ...MARKET });
const [, second] = daysFrom([hotel, breakfast, garden]);

describe("on the way", () => {
  const route = routeOf(second, {});

  it("is at a place, and then between two", () => {
    expect(whereAt(route, 1)).toMatchObject({ ...onWorld(MARKET), by: null });
    const between = whereAt(route, 1.5);
    expect(between?.by).toBe("drive");
    expect(between?.isWest).toBe(true);
    expect(between?.part).toBeCloseTo(0.5, 6);
  });

  it("ends where the last one is", () => {
    expect(whereAt(route, 99)).toMatchObject(onWorld(HOTEL));
  });

  it("follows a known road, also the other way round", () => {
    // Two points that lie off the straight line between the two.
    const road = "_p~iF~ps|U_ulLnnqC";
    const key = "47.6082,-122.3352>47.6097,-122.3422";
    const back = "47.6097,-122.3422>47.6082,-122.3352";
    const there = routeOf(second, { [key]: road }).stretches[0][0];
    const reversed = routeOf(second, { [back]: road }).stretches[0][0];
    expect(there.spots).toHaveLength(4);
    expect(there.spots[1]).toEqual(reversed.spots[2]);
    expect(there.spots[0]).toEqual(onWorld(HOTEL));
  });

  it("stays at the last place while a plan has none", () => {
    const crab = plan("crab", { day: NEXT, start_time: "09:30:00" });
    const [, day] = daysFrom([hotel, breakfast, crab, garden]);
    expect(whereAt(routeOf(day, {}), 2)).toMatchObject(onWorld(MARKET));
  });
});

describe("a plan without a place", () => {
  const flight = plan("flight", { start_time: "08:00:00" });
  const [first] = daysFrom([flight, hotel, dinner]);
  const { halts } = first;

  it("is where the first known place is, when nothing comes before it", () => {
    expect(halts[0].point).toBeNull();
    expect(placedAt(halts, 0)?.stop?.id).toBe("hotel");
    expect(whereAt(routeOf(first, {}), 0)).toMatchObject(onWorld(HOTEL));
  });

  it("is nowhere when no plan has a place", () => {
    expect(placedAt(halts.slice(0, 1), 0)).toBeUndefined();
  });
});

describe("the clock", () => {
  const route = routeOf(second, {});

  it("runs through a plan, and on to the next", () => {
    expect(clockAt(route, 1)).toBe(8 * 60);
    expect(clockAt(route, 1, 1)).toBe(9 * 60);
    expect(clockAt(route, 1.5)).toBe(9 * 60 + 30);
    expect(clockAt(route, 2)).toBe(10 * 60);
  });

  it("says nothing where no plan has a time", () => {
    const untimed = { start_time: null, end_time: null };
    const [, day] = daysFrom([
      { ...breakfast, ...untimed },
      { ...garden, ...untimed },
    ]);
    expect(clockAt(routeOf(day, {}), 0.5)).toBeNull();
  });

  it("reads like a clock", () => {
    expect(clockWords(0)).toBe("12:00 AM");
    expect(clockWords(14 * 60 + 5)).toBe("2:05 PM");
    expect(clockWords(25 * 60)).toBe("1:00 AM");
  });
});

describe("the light", () => {
  it("is gone at night, half there at sunset, and full by day", () => {
    expect(darkness(12 * 60, SUN)).toBe(0);
    expect(darkness(21 * 60, SUN)).toBeCloseTo(0.5, 6);
    expect(darkness(23 * 60, SUN)).toBe(1);
    expect(darkness(3 * 60, SUN)).toBe(1);
    expect(darkness(null, SUN)).toBe(0);
  });

  it("goes out between two days", () => {
    const trip = routeOf(joinDays(daysFrom([hotel, dinner, breakfast])), {});
    const dark = (moment: number) => darkAt(trip, moment, 0, () => SUN);
    expect(trip.halts[1].day).toBe(DAY);
    expect(trip.halts[2].day).toBe(NEXT);
    expect(dark(1.5)).toBeCloseTo(1, 6);
    expect(dark(2)).toBe(0);
  });
});

describe("playing", () => {
  it("takes longer for a longer way, within reason", () => {
    expect(paceOf(0).go).toBeLessThan(paceOf(0.2).go);
    expect(paceOf(0.2).go).toBeLessThan(paceOf(0.9).go);
    expect(paceOf(50).go).toBe(2600);
  });
});

describe("where the clock is now", () => {
  const { halts } = second;

  it("lies between the plan before and the one after", () => {
    expect(momentNow(halts, { today: NEXT, minutes: 9 * 60 })).toBe(1.5);
    expect(momentNow(halts, { today: NEXT, minutes: 23 * 60 })).toBe(3);
  });

  it("is nowhere on another day, or before the first plan", () => {
    expect(momentNow(halts, { today: DAY, minutes: 600 })).toBeNull();
    expect(momentNow(halts, { today: NEXT, minutes: 60 })).toBeNull();
  });
});
