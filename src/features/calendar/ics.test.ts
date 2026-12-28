import { describe, expect, it } from "vitest";
import type { Activity, Trip } from "@/lib/database.types";
import { buildCalendar } from "./ics";

const trip = { name: "Vermont; weekend" } as Trip;
const now = new Date("2026-12-28T12:00:00Z");

function plan(overrides: Partial<Activity>): Activity {
  return {
    id: "a1",
    title: "Dinner",
    category: "food",
    status: "planned",
    day: "2027-01-01",
    start_time: null,
    end_time: null,
    end_day: null,
    location: null,
    url: null,
    phone: null,
    confirmation: null,
    notes: null,
    ...overrides,
  } as Activity;
}

const lines = (activities: Activity[]) =>
  buildCalendar(trip, activities, now).split("\r\n");

describe("buildCalendar", () => {
  it("gives a timed plan a one-hour floating slot when no end is set", () => {
    const out = lines([plan({ start_time: "19:30:00" })]);
    expect(out).toContain("DTSTART:20270101T193000");
    expect(out).toContain("DTEND:20270101T203000");
  });

  it("rolls a late plan's default end into the next day", () => {
    const out = lines([plan({ start_time: "23:30:00" })]);
    expect(out).toContain("DTEND:20270102T003000");
  });

  it("ends a plan that runs past midnight on the next day", () => {
    const out = lines([plan({ start_time: "23:00:00", end_time: "01:30:00" })]);
    expect(out).toContain("DTSTART:20270101T230000");
    expect(out).toContain("DTEND:20270102T013000");
  });

  it("ends a night train on the day it arrives", () => {
    const out = lines([
      plan({
        category: "travel",
        start_time: "21:00:00",
        end_time: "22:15:00",
        end_day: "2027-01-02",
      }),
    ]);
    expect(out).toContain("DTEND:20270102T221500");
  });

  it("never sends a plan with no length", () => {
    const out = lines([plan({ start_time: "19:00:00", end_time: "19:00:00" })]);
    expect(out).toContain("DTEND:20270101T200000");
  });

  it("makes an untimed plan an all-day event", () => {
    const out = lines([plan({})]);
    expect(out).toContain("DTSTART;VALUE=DATE:20270101");
    expect(out).toContain("DTEND;VALUE=DATE:20270102");
  });

  it("ends a stay on check-out day", () => {
    const out = lines([
      plan({
        category: "lodging",
        start_time: "15:00:00",
        end_day: "2027-01-03",
      }),
    ]);
    expect(out).toContain("DTSTART;VALUE=DATE:20270101");
    expect(out).toContain("DTEND;VALUE=DATE:20270103");
  });

  it("leaves out maybes and skipped plans", () => {
    const out = lines([
      plan({ id: "a", status: "idea" }),
      plan({ id: "b", status: "skipped" }),
    ]);
    expect(out).not.toContain("BEGIN:VEVENT");
  });

  it("escapes punctuation and keeps the confirmation number", () => {
    const out = lines([
      plan({
        title: "Dinner, drinks",
        confirmation: "AB12",
        notes: "Line 1\nLine 2",
      }),
    ]);
    expect(out).toContain("SUMMARY:Dinner\\, drinks");
    expect(out).toContain("DESCRIPTION:Confirmation: AB12\\nLine 1\\nLine 2");
    expect(out).toContain("X-WR-CALNAME:Vermont\\; weekend");
  });

  it("folds long lines to 75 bytes", () => {
    const out = lines([plan({ notes: "x".repeat(300) })]);
    for (const line of out) {
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    }
    expect(out.join("").replaceAll(" ", "")).toContain("x".repeat(300));
  });
});
