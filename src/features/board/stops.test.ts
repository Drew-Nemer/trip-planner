import { describe, expect, it } from "vitest";
import { buildItinerary } from "@/features/itinerary/days";
import type { Activity, Person } from "@/lib/database.types";
import {
  hoursOf,
  isOver,
  type Look,
  leftToPack,
  nextStop,
  stopNow,
  stopsOf,
  wearingAt,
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
  it("leaves out what is not a place, and what was called off", () => {
    expect(days[0].stops.map((stop) => stop.id)).toEqual(["lunch", "lodge"]);
  });

  it("makes leaving a stay a stop of its own, at its time", () => {
    expect(days[1].stops.map((stop) => stop.id)).toEqual([
      "coffee",
      "out-lodge",
      "home",
    ]);
    expect(days[1].stops[1].name).toBe("Check out of Field Guide Lodge");
  });

  it("knows only the outfits of the one who walks", () => {
    expect(stops.map((stop) => stop.outfit)).toEqual([
      "cozy",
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

describe("wearingAt", () => {
  it("keeps an outfit on until the next one", () => {
    expect(wearingAt(stops, "out-lodge")).toBe("cozy");
    expect(wearingAt(stops, "home")).toBe("coat");
  });

  it("starts in the first one there is", () => {
    const [first, ...rest] = stops;
    expect(wearingAt([{ ...first, outfit: null }, ...rest], first.id)).toBe(
      "coat",
    );
    expect(wearingAt([], "lunch")).toBeNull();
  });
});

describe("leftToPack", () => {
  const look = (packed: number) =>
    ({ pieces: [1, 2, 3], packed }) as unknown as Look;
  it("says nothing about an untouched outfit far ahead", () => {
    expect(leftToPack(look(0), 9)).toBe(0);
    expect(leftToPack(look(0), 2)).toBe(3);
    expect(leftToPack(look(2), 9)).toBe(1);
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

  it("puts a stop behind her when it has ended", () => {
    expect(isOver(named("lunch"), at("2026-12-31", 23))).toBe(false);
    expect(isOver(named("lunch"), at("2027-01-01", 13.5))).toBe(false);
    expect(isOver(named("lunch"), at("2027-01-01", 14))).toBe(true);
    expect(isOver(named("lunch"), at("2027-01-02", 1))).toBe(true);
    expect(isOver(named("lunch"), null)).toBe(false);
  });

  it("counts a check-in as over once it is made", () => {
    expect(isOver(named("lodge"), at("2027-01-01", 15))).toBe(true);
    expect(isOver(named("out-lodge"), at("2027-01-02", 10))).toBe(false);
  });

  it("does not end a late night before it starts", () => {
    const late = plan("late", { start_time: "22:00:00", end_time: "01:00:00" });
    const stop = {
      ...named("lunch"),
      id: "late",
      time: late.start_time,
      plan: late,
    };
    expect(isOver(stop, at("2027-01-01", 23))).toBe(false);
  });

  it("finds the stop she is at or on her way to", () => {
    expect(stopNow(stops, at("2027-01-01", 9))?.id).toBe("lunch");
    expect(stopNow(stops, at("2027-01-02", 12))?.id).toBe("home");
    expect(stopNow(stops, at("2027-01-02", 23))?.id).toBe("home");
    expect(stopNow(stops, at("2026-12-28", 9))).toBeNull();
  });

  it("says from when to when, but not for a stay", () => {
    const show = {
      ...named("lunch"),
      plan: plan("show", { end_time: "14:30:00" }),
    };
    expect(hoursOf(show)).toBe("1:00 to 2:30");
    expect(hoursOf(named("lunch"))).toBe("1:00");
    expect(hoursOf(named("lodge"))).toBe("3:00");
    expect(hoursOf(named("out-lodge"))).toBe("11:00");
    expect(hoursOf({ ...named("lunch"), time: null })).toBeUndefined();
  });

  it("knows which stop to leave for next", () => {
    expect(nextStop(stops, at("2026-12-31", 20))?.id).toBe("lunch");
    expect(nextStop(stops, at("2027-01-01", 13.5))?.id).toBe("lodge");
    expect(nextStop(stops, at("2027-01-01", 20))?.id).toBe("coffee");
    expect(nextStop(stops, at("2027-01-02", 14))).toBeNull();
    expect(nextStop(stops, at("2026-12-28", 9))).toBeNull();
    expect(nextStop(stops, null)).toBeNull();
  });
});
