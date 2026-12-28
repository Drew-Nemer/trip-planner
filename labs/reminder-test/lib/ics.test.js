import { describe, expect, it } from "vitest";
import {
  alertFile,
  clock,
  FEED_HOURS,
  FEED_MINUTES,
  feedFile,
  stamp,
} from "./ics.js";

const now = new Date("2026-12-28T21:40:00Z");
const NEW_YORK = "America/New_York";

/** A calendar file's lines, with folded lines joined back up. */
const lines = (file) => file.replace(/\r\n /g, "").trimEnd().split("\r\n");

describe("stamp", () => {
  it("writes a moment in universal time", () => {
    expect(stamp(now)).toBe("20261228T214000Z");
  });
});

describe("clock", () => {
  it("reads the time in the phone's zone", () => {
    expect(clock(now, NEW_YORK)).toBe("4:40 PM");
    expect(clock(now, NEW_YORK, true)).toBe("4:40:00 PM");
  });

  it("falls back to universal time for a zone it does not know", () => {
    expect(clock(now, "Not/AZone")).toBe("9:40 PM UTC");
  });
});

describe("alertFile", () => {
  const at = new Date("2026-12-28T21:43:00Z");
  const file = alertFile({ at, round: "airplane", timeZone: NEW_YORK, now });

  it("holds one event at the chosen moment", () => {
    const all = lines(file);
    expect(all.filter((line) => line === "BEGIN:VEVENT")).toHaveLength(1);
    expect(all).toContain("DTSTART:20261228T214300Z");
    expect(all).toContain("DTEND:20261228T215300Z");
    expect(all).toContain("SUMMARY:Calendar alert: airplane mode");
  });

  it("carries an alarm that goes off as the event starts", () => {
    const all = lines(file);
    const alarm = all.slice(
      all.indexOf("BEGIN:VALARM"),
      all.indexOf("END:VALARM"),
    );
    expect(alarm).toContain("ACTION:DISPLAY");
    expect(alarm).toContain("TRIGGER:PT0S");
    // The alarm sits inside the event, which is what the standard asks.
    expect(all.indexOf("END:VALARM")).toBeLessThan(all.indexOf("END:VEVENT"));
  });

  it("says when it is due, in the phone's own time", () => {
    expect(file.replace(/\r\n /g, "")).toContain("Due at 4:43:00 PM.");
  });

  it("ends every line the way calendar apps expect and keeps lines short", () => {
    expect(file.endsWith("\r\n")).toBe(true);
    for (const line of file.trimEnd().split("\r\n"))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe("feedFile", () => {
  const from = new Date("2026-12-28T21:40:00Z");

  it("has one alert for each of the planned times", () => {
    const all = lines(feedFile({ from, timeZone: NEW_YORK, now }));
    expect(all.filter((line) => line === "BEGIN:VALARM")).toHaveLength(
      FEED_MINUTES.length,
    );
    expect(all).toContain("DTSTART:20261228T214500Z");
    expect(all).toContain("DTSTART:20261228T221000Z");
    expect(all).toContain("DTSTART:20261228T231000Z");
  });

  it("stamps each alert with the moment this copy was made", () => {
    const later = new Date("2026-12-28T22:02:00Z");
    const all = lines(feedFile({ from, timeZone: NEW_YORK, now: later }));
    expect(all).toContain("SUMMARY:Feed alert 2 of 3\\, copy from 5:02 PM");
  });

  it("keeps the same event ids from one copy to the next, so alerts are not doubled", () => {
    const ids = (file) => lines(file).filter((line) => line.startsWith("UID:"));
    const later = new Date("2026-12-28T22:02:00Z");
    expect(ids(feedFile({ from, timeZone: NEW_YORK, now: later }))).toEqual(
      ids(feedFile({ from, timeZone: NEW_YORK, now })),
    );
  });

  it("goes empty once the test is long over", () => {
    const muchLater = new Date(from.getTime() + (FEED_HOURS * 60 + 1) * 60_000);
    const all = lines(feedFile({ from, timeZone: NEW_YORK, now: muchLater }));
    expect(all).not.toContain("BEGIN:VEVENT");
    expect(all[0]).toBe("BEGIN:VCALENDAR");
  });
});
