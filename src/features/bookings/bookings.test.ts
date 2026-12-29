import { describe, expect, it } from "vitest";
import {
  bookingKind,
  type Entry,
  findGaps,
  isBooking,
  listBookings,
  neededAt,
  readOnly,
} from "./bookings";
import { plan } from "./plan.fixture";

const TRIP = { start_date: "2027-01-01", end_date: "2027-01-03" };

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
    entry.type === "gap"
      ? `? ${entry.gap.text}`
      : `${entry.next ? "> " : ""}${entry.plan.title}`,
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
    expect(neededAt(inn, null)).toEqual({ day: "2027-01-01", time: "15:00" });
    expect(neededAt(inn, "2027-01-01").time).toBe("15:00");
    expect(neededAt(inn, "2027-01-02")).toEqual({
      day: "2027-01-02",
      time: null,
    });
    expect(neededAt(inn, "2027-01-03")).toEqual({
      day: "2027-01-03",
      time: "11:00",
    });
  });
});

describe("listBookings", () => {
  it("lists them by day before the trip, the first one next", () => {
    expect(read(ALL, [], at("2026-12-28", 18))).toEqual([
      ["2027-01-01", ["> Train up", "Check in at the Fern Inn"]],
      ["2027-01-02", ["Dinner at Alma", "Late jazz"]],
    ]);
  });

  it("puts what comes next first, and where she stays after it", () => {
    const list = listBookings(ALL, [], at("2027-01-02", 10));
    expect(list.days.map(({ entries }) => names(entries))).toEqual([
      ["> Dinner at Alma", "Late jazz", "Check in at the Fern Inn"],
    ]);
    expect(list.earlier.map(({ title }) => title)).toEqual(["Train up"]);
  });

  it("falls back on the stay when nothing else is ahead", () => {
    expect(read([inn], [], at("2027-01-02", 10))).toEqual([
      ["2027-01-02", ["> Check in at the Fern Inn"]],
    ]);
  });

  it("hides nothing while the time is not known", () => {
    const list = listBookings(ALL, [], null);
    expect(list.earlier).toEqual([]);
    expect(list.days).toHaveLength(2);
  });

  it("shows one kind at a time and still counts the rest", () => {
    const gaps = findGaps(TRIP, [train, dinner, show], null);
    const list = listBookings([train, dinner, show], gaps, null, "food");
    expect(list.days.map(({ entries }) => names(entries))).toEqual([
      ["> Dinner at Alma"],
    ]);
    expect(list.counts).toEqual({
      all: 4,
      travel: 1,
      stays: 1,
      food: 1,
      activities: 1,
      missing: 1,
    });
  });
});

describe("findGaps", () => {
  it("finds the night with no bed and the table nobody booked", () => {
    const table = plan({
      title: "Dinner at the mill",
      category: "food",
      status: "planned",
      start_time: "19:00:00",
    });
    const gaps = findGaps(TRIP, [table], null);
    expect(gaps.map(({ text }) => text)).toEqual([
      "Nowhere to stay is on the plan yet",
      "Dinner at the mill",
    ]);
    expect(read([table], gaps, null, "missing")).toEqual([
      [
        "2027-01-01",
        ["? Dinner at the mill", "? Nowhere to stay is on the plan yet"],
      ],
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
    expect(
      findGaps(TRIP, [inn, ski, border], null).map(({ text }) => text),
    ).toEqual(["Ski day"]);
  });

  it("says nothing of what is booked already, or of days gone by", () => {
    expect(findGaps(TRIP, [inn, dinner], null)).toEqual([]);
    expect(findGaps(TRIP, [], null)).toEqual([]);
    const missed = plan({
      title: "Museum tour",
      status: "planned",
      start_time: "10:00:00",
    });
    expect(findGaps(TRIP, [inn, missed], "2027-01-02")).toEqual([]);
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
