import { describe, expect, it } from "vitest";
import { checkTrip } from "@/features/itinerary/trip-check";
import { stepsOf } from "@/features/next-step/steps";
import type { Activity } from "@/lib/database.types";
import {
  bookingKind,
  type Entry,
  gapsFrom,
  gapsInFrame,
  isBooking,
  listBookings,
  neededAt,
  readOnly,
} from "./bookings";
import { plan } from "./plan.fixture";

const TRIP = { start_date: "2027-01-01", end_date: "2027-01-03" };
const findGaps = (
  trip: typeof TRIP,
  plans: Activity[],
  today: string | null = null,
) =>
  gapsFrom(
    checkTrip(trip, plans, { from: today ?? undefined }),
    plans,
    trip,
    today,
  );

const train = plan({
  title: "Train up",
  category: "travel",
  start_time: "09:05:00",
  end_time: "13:20:00",
  confirmation: "TRN100",
});
const inn = plan({
  title: "Check in at the Fern Inn",
  category: "lodging",
  start_time: "15:00:00",
  end_time: "11:00:00",
  end_day: "2027-01-03",
  confirmation: "FRN200",
});
const dinner = plan({
  title: "Dinner at Alma",
  category: "food",
  day: "2027-01-02",
  start_time: "19:30:00",
});
const lunch = plan({
  title: "Lunch somewhere",
  category: "food",
  status: "planned",
  day: "2027-01-02",
  start_time: "12:00:00",
});
const show = plan({
  title: "Late jazz",
  day: "2027-01-02",
  start_time: "22:15:00",
  end_time: "01:30:00",
});
const at = (today: string, hour: number) => ({ today, minutes: hour * 60 });
const ALL = [dinner, show, inn, lunch, train];

const names = (entries: Entry[]) =>
  entries.map((entry) =>
    entry.type === "gap" ? `? ${entry.gap.text}` : entry.plan.title,
  );
const read = (...args: Parameters<typeof listBookings>) =>
  listBookings(...args).days.map(({ day, entries }) => [day, names(entries)]);

describe("isBooking", () => {
  it("reads the number as well as the status", () => {
    expect(isBooking({ status: "booked", confirmation: null })).toBe(true);
    expect(isBooking({ status: "done", confirmation: "A1" })).toBe(true);
    expect(isBooking({ status: "planned", confirmation: " " })).toBe(false);
    expect(isBooking({ status: "skipped", confirmation: "A1" })).toBe(false);
  });
});

describe("bookingKind", () => {
  it("files everything that is not travel, a stay or food under activities", () => {
    expect(bookingKind({ category: "lodging" })).toBe("stays");
    expect(bookingKind({ category: "downtime" })).toBe("activities");
    expect(bookingKind({ category: "photo" })).toBe("activities");
  });
});

describe("neededAt", () => {
  it("moves a stay along with the days, and puts check-out at its hour", () => {
    const start = { day: "2027-01-01", at: 15 * 60 };
    expect(neededAt(inn, null)).toEqual(start);
    expect(neededAt(inn, at("2027-01-01", 14))).toEqual(start);
    expect(neededAt(inn, at("2027-01-01", 15)).at).toBeNull();
    expect(neededAt(inn, at("2027-01-02", 9))).toEqual({
      day: "2027-01-02",
      at: null,
    });
    expect(neededAt(inn, at("2027-01-03", 9))).toEqual({
      day: "2027-01-03",
      at: 11 * 60,
    });
  });
});

describe("listBookings", () => {
  it("lists them by day before the trip, the first one first", () => {
    expect(read(ALL, [], at("2026-12-28", 18))).toEqual([
      ["2027-01-01", ["Train up", "Check in at the Fern Inn"]],
      ["2027-01-02", ["Dinner at Alma", "Late jazz"]],
    ]);
  });

  it("puts a plan for a part of the day where the day list has it", () => {
    const skiing = plan({ title: "Skiing", day: "2027-01-02", place_at: 540 });
    const spa = plan({ title: "Spa", day: "2027-01-02" });
    const list = [spa, dinner, skiing];
    expect(read(list, [], at("2027-01-02", 8))[0][1]).toEqual([
      "Skiing",
      "Dinner at Alma",
      "Spa",
    ]);
  });

  it("puts what comes next first, and where she stays after it", () => {
    const list = listBookings(ALL, [], at("2027-01-02", 10));
    expect(list.days.map(({ entries }) => names(entries))).toEqual([
      ["Dinner at Alma", "Late jazz", "Check in at the Fern Inn"],
    ]);
    expect(list.earlier.map(({ title }) => title)).toEqual(["Train up"]);
  });

  it("falls back on the stay when nothing else is ahead", () => {
    expect(read([inn], [], at("2027-01-02", 10))).toEqual([
      ["2027-01-02", ["Check in at the Fern Inn"]],
    ]);
  });

  it("hides nothing while the time is not known", () => {
    const list = listBookings(ALL, [], null);
    expect(list.earlier).toEqual([]);
    expect(list.days).toHaveLength(2);
  });

  it("shows one kind at a time and still counts the rest", () => {
    const gaps = findGaps(TRIP, [train, dinner, show]);
    const list = listBookings([train, dinner, show], gaps, null, "food");
    expect(list.days.map(({ entries }) => names(entries))).toEqual([
      ["Dinner at Alma"],
    ]);
    expect(list.counts).toEqual({
      all: 3,
      travel: 1,
      stays: 0,
      food: 1,
      activities: 1,
      missing: 1,
    });
  });
});

describe("gapsFrom", () => {
  it("finds the nights with no bed and the table nobody booked", () => {
    const table = plan({
      title: "Dinner at the mill?",
      category: "food",
      status: "planned",
      start_time: "19:00:00",
    });
    const gaps = findGaps(TRIP, [table]);
    expect(gaps.map(({ text, nights }) => nights ?? text)).toEqual([
      "2 nights, Fri to Sun",
      "Dinner at the mill, no table",
    ]);
    expect(gaps[1].checks).toHaveLength(1);
    expect(read([table], gaps, null, "missing")).toEqual([
      ["2027-01-01", ["? Dinner at the mill, no table", "? A place to stay"]],
    ]);
  });

  it("makes one line of each run of nights", () => {
    const week = { start_date: "2027-01-01", end_date: "2027-01-06" };
    const one = plan({ ...inn, day: "2027-01-02", end_day: "2027-01-03" });
    const gaps = findGaps(week, [one]);
    expect(gaps.map(({ nights }) => nights)).toEqual([
      "Friday night",
      "3 nights, Sun to Wed",
    ]);
    expect(gaps.map(({ day, start }) => [day, start?.stayUntil])).toEqual([
      ["2027-01-01", "2027-01-02"],
      ["2027-01-03", "2027-01-06"],
    ]);
  });

  it("asks once for a train nobody booked, whatever is wrong with it", () => {
    const night = plan({
      title: "Night train",
      category: "travel",
      status: "planned",
      start_time: "09:00:00",
      end_time: "12:00:00",
    });
    expect(findGaps(TRIP, [inn, night]).map(({ text }) => text)).toEqual([
      "Night train, no ticket",
    ]);
  });

  it("asks for a ticket that can be bought, not for a passport", () => {
    const ski = plan({
      title: "Ski day",
      status: "planned",
      entry: "Lift tickets",
    });
    const border = plan({
      title: "Drive over the border",
      category: "travel",
      status: "planned",
      entry: "Passports",
    });
    expect(findGaps(TRIP, [inn, ski, border]).map(({ text }) => text)).toEqual([
      "Ski day, no lift tickets",
    ]);
  });

  it("says nothing of what is booked already, or of days gone by", () => {
    expect(findGaps(TRIP, [inn, dinner])).toEqual([]);
    expect(findGaps(TRIP, [])).toEqual([]);
    const missed = plan({
      title: "Museum tour",
      status: "planned",
      start_time: "10:00:00",
    });
    expect(findGaps(TRIP, [inn, missed], "2027-01-02")).toEqual([]);
  });

  it("leaves out what somebody said needs no booking", () => {
    expect(gapsFrom([], [lunch], TRIP, null)).toEqual([]);
  });
});

describe("gapsInFrame", () => {
  const missing = (plans: Activity[], gaps = findGaps(TRIP, plans)) => [
    ...gaps,
    ...gapsInFrame(stepsOf({ trip: TRIP, places: [], plans }), gaps, plans),
  ];

  it("has a space for the ways and the bed before anything is booked", () => {
    expect(read([], missing([]), null)).toEqual([
      ["2027-01-01", ["? The way there", "? A place to stay"]],
      ["2027-01-03", ["? The way home"]],
    ]);
  });

  it("fills up, and asks for a bed only once", () => {
    expect(read([train], missing([train]), null)).toEqual([
      ["2027-01-01", ["Train up", "? A place to stay"]],
      ["2027-01-03", ["? The way home"]],
    ]);
    expect(read([train, inn], missing([train, inn]), null)).toEqual([
      ["2027-01-01", ["Train up", "Check in at the Fern Inn"]],
      ["2027-01-03", ["? The way home"]],
    ]);
  });

  it("takes a shuttle with a ticket for the way to the next place", () => {
    const places = [
      { name: "Stowe", from: "2027-01-01", to: "2027-01-02" },
      { name: "Burlington", from: "2027-01-02", to: "2027-01-03" },
    ];
    const ways = (plans: Activity[]) =>
      gapsInFrame(stepsOf({ trip: TRIP, places, plans }), [], plans)
        .filter(({ kind }) => kind === "travel")
        .map(({ text }) => text);
    const shuttle = plan({
      title: "Shuttle to Burlington",
      category: "travel",
      day: "2027-01-02",
    });
    expect(ways([{ ...shuttle, status: "planned" }])).toContain(
      "The way to the next place",
    );
    expect(ways([shuttle])).toEqual(["The way there", "The way home"]);
  });
});

describe("readOnly", () => {
  it("reads what the address can ask for, and nothing else", () => {
    expect(readOnly("food")).toBe("food");
    expect(readOnly("missing")).toBe("missing");
    expect(readOnly("toString")).toBeNull();
    expect(readOnly(["food"])).toBeNull();
    expect(readOnly(undefined)).toBeNull();
  });
});
