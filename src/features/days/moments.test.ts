import { describe, expect, it } from "vitest";
import { stopsOf } from "@/features/board/stops";
import { buildItinerary } from "@/features/itinerary/days";
import { stampOf } from "@/features/itinerary/over";
import { whereInDay } from "@/features/now/where";
import type { Activity } from "@/lib/database.types";
import { type Clock, factOf, momentOf, shortFactOf } from "./moments";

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
