import { describe, expect, it } from "vitest";
import { stopsOf } from "@/features/board/stops";
import { buildItinerary } from "@/features/itinerary/days";
import { stampOf } from "@/features/itinerary/over";
import { whereInDay } from "@/features/now/where";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import {
  type Clock,
  factOf,
  frontOf,
  leadOf,
  momentOf,
  rowOf,
  shortFactOf,
} from "./moments";

const plan = (id: string, over: Partial<Activity>) =>
  ({
    id,
    title: id,
    category: "activity",
    status: "planned",
    day: "2027-01-02",
    start_time: null,
    end_time: null,
    end_day: null,
    location: null,
    travel_mode: null,
    created_at: "2026-12-01T00:00:00Z",
    ...over,
  }) as Activity;

const trip = { start_date: "2027-01-01", end_date: "2027-01-03" };
const coffee = plan("Coffee", {
  category: "food",
  start_time: "09:00:00",
  end_time: "10:00:00",
});
const ski = plan("Ski", {
  start_time: "11:00:00",
  end_time: "14:00:00",
  location: "Spruce Peak, 7412 Mountain Rd",
});
const idea = plan("Hot tub", { status: "idea", start_time: "16:00:00" });
const dinner = plan("Dinner", {
  category: "food",
  start_time: "19:30:00",
  end_time: "21:00:00",
  location: "12 Main St, Stowe",
});
const plans = [coffee, ski, idea, dinner];
const facts = { trip, plans, timings: new Map() };

const stops =
  stopsOf(buildItinerary(trip, plans), [], null).find(
    ({ day }) => day === "2027-01-02",
  )?.stops ?? [];
const day = { day: "2027-01-02", stops };

const at = (today: string, hours: number, minutes = 0): Clock => {
  const now = { today, minutes: hours * 60 + minutes };
  return { now, where: whereInDay({ ...facts, now: stampOf(now) }) };
};
const names = (list: { name: string }[]) => list.map(({ name }) => name);

describe("momentOf", () => {
  it("opens a day still to come with its first plan", () => {
    const moment = momentOf(day, at("2027-01-01", 12), facts);
    expect(moment.heading?.name).toBe("Coffee");
    expect(moment.before).toEqual([]);
    expect(names(moment.after)).toEqual(["Ski", "Hot tub", "Dinner"]);
    expect(moment.over).toBe(false);
  });

  it("closes a day gone by with its last plan", () => {
    const moment = momentOf(day, at("2027-01-03", 9), facts);
    expect(moment.heading?.name).toBe("Dinner");
    expect(moment.lines.at(-1)).toBe("Done");
    expect(moment.over).toBe(true);
    expect(moment.after).toEqual([]);
  });

  it("is about what comes next, and says what she is at until then", () => {
    const moment = momentOf(day, at("2027-01-02", 12), facts);
    expect(moment.heading?.name).toBe("Dinner");
    expect(moment.meanwhile).toEqual({ name: "Ski", until: "2:00" });
    expect(names(moment.before)).toEqual(["Coffee", "Ski", "Hot tub"]);
  });

  it("names the place, but not when that is only a street", () => {
    const morning = momentOf(day, at("2027-01-02", 10, 15), facts);
    expect(morning.lines[0]).toBe("Spruce Peak, 11 AM");
    const evening = momentOf(day, at("2027-01-02", 15), facts);
    expect(evening.lines[0]).toBe("7:30 PM");
  });

  it("does not say the place again when the plan is named after it", () => {
    const named = {
      ...stops[0],
      name: "Dinner at Harrison's",
      plan: { ...coffee, location: "Harrison's Restaurant, Stowe" },
    };
    const moment = momentOf({ ...day, stops: [named] }, null, facts);
    expect(moment.lines[0]).toBe("9 AM");
  });

  it("has no heading while there are only ideas", () => {
    const ideas = stops.filter(({ name }) => name === "Hot tub");
    const moment = momentOf({ ...day, stops: ideas }, null, facts);
    expect(moment.heading).toBeNull();
    expect(names(moment.after)).toEqual(["Hot tub"]);
  });
});

describe("the plan in front on a phone", () => {
  const DAY = "2027-01-02";
  /** The same day, with an outfit for the plans named here. */
  const dressed = (...ids: string[]) =>
    stops.map((stop) => ({
      ...stop,
      outfit: ids.includes(stop.name) ? `for ${stop.name}` : null,
    }));
  const leadOn = (clock: Clock, ...ids: string[]) =>
    leadOf(
      DAY,
      momentOf({ day: DAY, stops: dressed(...ids) }, clock, facts),
      clock,
    )?.name;

  it("is the first one she dresses for, on a day to come", () => {
    const before = at("2027-01-01", 12);
    expect(leadOn(before, "Dinner")).toBe("Dinner");
    expect(leadOn(before, "Ski", "Dinner")).toBe("Ski");
    expect(leadOn(before, "Hot tub")).toBe("Coffee");
    expect(leadOn(before)).toBe("Coffee");
  });

  it("is what comes next today, whatever she wears to it", () => {
    expect(leadOn(at(DAY, 10, 15), "Dinner")).toBe("Ski");
  });

  it("has her in its own outfit or in the one she still wears", () => {
    const row = dressed("Coffee", "Hot tub", "Dinner");
    const wears = row.map((stop) => frontOf(row, stop, null, facts).wears);
    expect(wears).toEqual([
      "for Coffee",
      "for Coffee",
      "for Hot tub",
      "for Dinner",
    ]);
  });

  it("never has her in what is for later", () => {
    const row = dressed("Dinner");
    expect(frontOf(row, row[0], null, facts).wears).toBeNull();
  });

  it("says when to come in, what was called off and what is only an idea", () => {
    const lines = (over: Partial<Activity>, clock: Clock = null) => {
      const stop = { ...stops[0], plan: { ...coffee, ...over } };
      return frontOf([stop], stop, clock, facts).lines;
    };
    const lodge = { category: "lodging", start_time: "15:00:00" } as const;
    expect(lines(lodge)).toEqual(["Check in, 9 AM"]);
    expect(lines({ status: "skipped" })).toEqual(["9 AM", "Skipped"]);
    expect(lines({ status: "idea" })).toEqual(["9 AM", "Still an idea"]);
  });

  it("closes the day with the bed they go back to", () => {
    const tonight = plan("Check in at Pine Lodge", { category: "lodging" });
    const row = rowOf({ ...day, tonight });
    expect(names(row)).toEqual([...names(stops), "Pine Lodge"]);
    expect(frontOf(row, row[4], null, facts).lines).toEqual(["Tonight"]);
    expect(rowOf({ ...day, tonight: null })).toBe(stops);
  });
});

describe("a ride before the next plan", () => {
  const taxi = plan("Taxi to the lodge", {
    category: "travel",
    travel_mode: "ride",
    start_time: "18:15:00",
    travel_minutes: 30,
  });
  const timing = (leaveBy: string) =>
    new Map([
      [
        dinner.id,
        { travelMinutes: 20, leaveBy, getReadyBy: null } as PlanTiming,
      ],
    ]);
  const seen = (minutes: number, timings: Map<string, PlanTiming>) => {
    const ridden = { trip, plans: [ski, taxi, dinner], timings };
    const [, { stops }] = stopsOf(buildItinerary(trip, ridden.plans), [], null);
    const now = { today: "2027-01-02", minutes: 18 * 60 + minutes };
    const clock = { now, where: whereInDay({ ...ridden, now: stampOf(now) }) };
    const moment = momentOf({ day: "2027-01-02", stops }, clock, ridden);
    return [moment.lines.at(-1), moment.meanwhile?.name ?? null];
  };

  it("says when to leave for it, not that they are on their way there", () => {
    const later = timing("19:05:00");
    expect(seen(20, later)).toEqual(["Leave by 7:05", "Taxi to the lodge"]);
    expect(seen(46, later)).toEqual(["Leave by 7:05", null]);
    expect(seen(56, later)).toEqual(["Time to leave", null]);
    expect(seen(71, later)).toEqual(["On the way", null]);
  });

  it("is the way there when nobody knows a time to leave after it", () => {
    expect(seen(20, new Map())).toEqual(["On the way", "Taxi to the lodge"]);
  });
});

describe("a day of plans with only a part of the day", () => {
  const ride = plan("Horses", { place_at: 540 });
  const photos = plan("Photos", { place_at: 900 });
  const show = plan("Snow show", {
    start_time: "17:00:00",
    end_time: "18:00:00",
  });
  // As the database gives them: those with no hour in any order.
  const loose = { ...facts, plans: [show, photos, ride] };
  const [, { stops }] = stopsOf(buildItinerary(trip, loose.plans), [], null);
  const today = { day: "2027-01-02", stops };
  const seen = (hours: number, minutes = 0) => {
    const now = { today: "2027-01-02", minutes: hours * 60 + minutes };
    const clock = { now, where: whereInDay({ ...loose, now: stampOf(now) }) };
    const { heading, meanwhile, lines } = momentOf(today, clock, loose);
    return [
      heading?.name,
      lines.join(", "),
      meanwhile?.name ?? null,
      factOf(today, clock),
    ];
  };

  it("is about the next one, and says what the time is for", () => {
    expect(seen(8, 20)).toEqual(["Horses", "Morning", null, "Today"]);
    expect(seen(9, 30)).toEqual([
      "Photos",
      "Afternoon",
      "Horses",
      "Now: Horses",
    ]);
    expect(seen(12)).toEqual(["Photos", "Afternoon", null, "Today"]);
    expect(seen(15, 30)).toEqual([
      "Snow show",
      "5 PM",
      "Photos",
      "Now: Photos",
    ]);
    expect(seen(22)[0]).toBe("Snow show");
  });

  it("stays with the last one while its part of the day lasts", () => {
    const now = { today: "2027-01-02", minutes: 21 * 60 };
    const drinks = plan("Drinks", { place_at: 1230 });
    const plans = [...loose.plans, drinks];
    const [, evening] = stopsOf(buildItinerary(trip, plans), [], null);
    const where = whereInDay({ ...loose, plans, now: stampOf(now) });
    const moment = momentOf(evening, { now, where }, { ...loose, plans });
    expect(moment.heading?.name).toBe("Drinks");
    expect(moment.lines).toEqual(["Evening", "Now"]);
    expect(moment.meanwhile).toBeNull();
  });
});

describe("the fact under a day's name", () => {
  it("counts from today", () => {
    expect(shortFactOf("2027-01-02", "2027-01-02")).toBe("Today");
    expect(shortFactOf("2027-01-02", "2027-01-01")).toBe("Tomorrow");
    expect(shortFactOf("2027-01-02", "2026-12-29")).toBe("In 4 days");
    expect(shortFactOf("2027-01-02", "2027-01-03")).toBe("Yesterday");
    expect(shortFactOf("2027-01-02", undefined)).toBe("Jan 2");
  });

  it("says what she is at, or until when she is free", () => {
    expect(factOf(day, at("2027-01-02", 12))).toBe("Ski until 2 PM");
    expect(factOf(day, at("2027-01-02", 15))).toBe("Today, free until 7:30 PM");
    expect(factOf(day, null)).toBeNull();
  });
});
