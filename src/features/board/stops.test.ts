import { describe, expect, it } from "vitest";
import { buildItinerary } from "@/features/itinerary/days";
import { stampOf } from "@/features/itinerary/over";
import { whereInDay } from "@/features/now/where";
import type { Activity, Person } from "@/lib/database.types";
import {
  isOver,
  type Look,
  leftToPack,
  stopNow,
  stopsOf,
  whoWalks,
} from "./stops";

const plan = (id: string, over: Partial<Activity>) =>
  ({
    id,
    title: id,
    category: "activity",
    status: "planned",
    day: "2027-01-01",
    start_time: null,
    end_time: null,
    end_day: null,
    location: null,
    travel_mode: null,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  }) as Activity;

const trip = { start_date: "2027-01-01", end_date: "2027-01-02" };
const maya = { id: "maya", name: "Maya" } as Person;
const sam = { id: "sam", name: "Sam" } as Person;

const lodge = plan("lodge", {
  title: "Field Guide Lodge",
  category: "lodging",
  start_time: "15:00:00",
  end_day: "2027-01-02",
  end_time: "11:00:00",
});
const wake = plan("wake", {
  title: "Wake up",
  category: "downtime",
  start_time: "07:00:00",
});
const lunch = plan("lunch", { category: "food", start_time: "13:00:00" });
const off = plan("off", { status: "skipped" });
const coffee = plan("coffee", {
  category: "food",
  day: "2027-01-02",
  start_time: "08:00:00",
});
const home = plan("home", {
  category: "travel",
  day: "2027-01-02",
  start_time: "14:00:00",
});
const plans = [lodge, wake, lunch, off, coffee, home];
const days = stopsOf(
  buildItinerary(trip as Parameters<typeof buildItinerary>[0], plans),
  [
    { id: "cozy", person_id: "maya", plans: [lunch] },
    { id: "suit", person_id: "sam", plans: [coffee] },
    { id: "coat", person_id: null, plans: [home] },
  ],
  maya,
);
const stops = days.flatMap((day) => day.stops);

describe("stopsOf", () => {
  it("leaves out what is not a place, but not what was skipped", () => {
    expect(days[0].stops.map((stop) => stop.id)).toEqual([
      "lunch",
      "lodge",
      "off",
    ]);
  });

  it("makes leaving a stay a stop of its own, at its time", () => {
    expect(days[1].stops.map((stop) => stop.id)).toEqual([
      "coffee",
      "out-lodge",
      "home",
    ]);
    expect(days[1].stops[1].name).toBe("Check out of Field Guide Lodge");
  });

  it("leaves a stay before the journey away, and not for a ride and back", () => {
    const order = (...on: Activity[]) =>
      stopsOf(
        buildItinerary(trip, [lodge, coffee, ...on]),
        [],
        maya,
      )[1].stops.map(({ id }) => id);
    const ride = (id: string, start: string, over: Partial<Activity> = {}) =>
      plan(id, {
        category: "travel",
        day: "2027-01-02",
        start_time: `${start}:00`,
        ...over,
      });
    const away = ["coffee", "out-lodge", "Drive home"];
    expect(order(ride("Drive home", "11:00", { goes_to: "home" }))).toEqual(
      away,
    );
    expect(order(ride("Drive home", "09:00", { goes_to: "home" }))).toEqual(
      away,
    );
    expect(order(ride("Drive to the coast", "11:00"))[1]).toBe("out-lodge");
    expect(order(ride("Train north", "09:15"))[1]).toBe("out-lodge");
    expect(
      order(ride("Drive to the coast", "09:00", { end_time: "12:00:00" }))[1],
    ).toBe("out-lodge");
    const back = ride("Back to the lodge", "10:00");
    expect(order(ride("Drive to breakfast", "09:00")).at(-1)).toBe("out-lodge");
    expect(order(ride("Train to the market", "09:00"), back).at(-1)).toBe(
      "out-lodge",
    );
    const late = ride("Back to the lodge", "11:00", { goes_to: "stay" });
    expect(order(ride("Drive to breakfast", "09:00"), late).at(-1)).toBe(
      "out-lodge",
    );
  });

  it("puts a plan for the morning before a check-out at eleven", () => {
    const ride = plan("ride", { day: "2027-01-02", place_at: 540 });
    const shop = plan("shop", { day: "2027-01-02", place_at: 900 });
    const [, last] = stopsOf(
      buildItinerary(trip as Parameters<typeof buildItinerary>[0], [
        lodge,
        ride,
        shop,
        home,
      ]),
      [],
      maya,
    );
    expect(last.stops.map((stop) => stop.id)).toEqual([
      "ride",
      "out-lodge",
      "home",
      "shop",
    ]);
  });

  it("knows only the outfits of the one who walks", () => {
    expect(stops.map((stop) => stop.outfit)).toEqual([
      "cozy",
      null,
      null,
      null,
      null,
      "coat",
    ]);
  });
});

describe("whoWalks", () => {
  it("is the first with an outfit, unless someone is asked for", () => {
    const outfits = [{ person_id: "sam" }];
    expect(whoWalks([maya, sam], outfits)).toBe(sam);
    expect(whoWalks([maya, sam], outfits, "maya")).toBe(maya);
    expect(whoWalks([maya, sam], [])).toBe(maya);
    expect(whoWalks([], [])).toBeNull();
  });
});

describe("leftToPack", () => {
  const look = (packed: number) =>
    ({
      bag: [0, 1, 2].map((at) => ({ packed: at < packed })),
    }) as unknown as Look;
  it("stays calm until the last week before leaving", () => {
    expect(leftToPack(look(0), 8)).toBe(0);
    expect(leftToPack(look(2), 8)).toBe(0);
    expect(leftToPack(look(0), 7)).toBe(3);
    expect(leftToPack(look(2), -1)).toBe(1);
    expect(leftToPack(look(0), null)).toBe(0);
    expect(leftToPack(undefined, 0)).toBe(0);
  });
});

describe("the time", () => {
  const at = (today: string, hour: number) => ({ today, minutes: hour * 60 });
  const named = (id: string) => {
    const stop = stops.find((one) => one.id === id);
    if (!stop) throw new Error(id);
    return stop;
  };
  const over = (id: string, now: ReturnType<typeof at> | null) =>
    isOver(named(id), plans, now);
  const whereAt = (now: ReturnType<typeof at>) =>
    stopNow(
      stops,
      whereInDay({ trip, plans, timings: new Map(), now: stampOf(now) }),
      now,
    )?.id;

  it("puts a stop behind her when it has ended", () => {
    expect(over("lunch", at("2026-12-31", 23))).toBe(false);
    expect(over("lunch", at("2027-01-01", 13.5))).toBe(false);
    expect(over("lunch", at("2027-01-01", 15))).toBe(true);
    expect(over("lunch", at("2027-01-02", 1))).toBe(true);
    expect(over("lunch", null)).toBe(false);
  });

  it("counts a check-in as over once it is made", () => {
    expect(over("lodge", at("2027-01-01", 15))).toBe(true);
    expect(over("out-lodge", at("2027-01-02", 10))).toBe(false);
  });

  it("finds the stop she is at or on her way to", () => {
    expect(whereAt(at("2027-01-01", 9))).toBe("lunch");
    expect(whereAt(at("2027-01-01", 13.5))).toBe("lunch");
    expect(whereAt(at("2027-01-02", 10.5))).toBe("out-lodge");
    expect(whereAt(at("2027-01-02", 12))).toBe("home");
  });

  it("follows plans that only have a part of the day", () => {
    const loose = [
      plan("photos", { place_at: 900 }),
      plan("ride", { place_at: 540 }),
      plan("show", { start_time: "17:00:00", end_time: "18:00:00" }),
    ];
    const [today] = stopsOf(
      buildItinerary(trip as Parameters<typeof buildItinerary>[0], loose),
      [],
      maya,
    );
    const standsAt = (hour: number) => {
      const now = at("2027-01-01", hour);
      const facts = { trip, plans: loose, timings: new Map() };
      const where = whereInDay({ ...facts, now: stampOf(now) });
      return stopNow(today.stops, where, now)?.id;
    };
    expect([8, 10, 12, 16, 17.2, 20].map(standsAt)).toEqual([
      "ride",
      "ride",
      "photos",
      "photos",
      "show",
      "show",
    ]);
  });

  it("stays at the last stop of a day in the evening, not at tomorrow's", () => {
    expect(whereAt(at("2027-01-01", 20))).toBe("lodge");
    expect(whereAt(at("2027-01-02", 23))).toBe("home");
    expect(whereAt(at("2026-12-28", 9))).toBeUndefined();
  });
});
