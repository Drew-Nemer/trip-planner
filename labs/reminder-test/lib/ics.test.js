import { describe, expect, it } from "vitest";
import {
  CALENDAR_NAME,
  clock,
  feedFile,
  LAST_MINUTES,
  ROUND_MINUTES,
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
  });

  it("falls back to universal time for a zone it does not know", () => {
    expect(clock(now, "Not/AZone")).toBe("9:40 PM UTC");
  });
});

describe("feedFile", () => {
  const from = new Date("2026-12-28T21:40:00Z");
  const later = new Date("2026-12-28T22:02:00Z");
  const file = feedFile({ from, timeZone: NEW_YORK, now });

  it("has one alert for each round and a last one", () => {
    const all = lines(file);
    const starts = all.filter((line) => line.startsWith("DTSTART:"));
    expect(starts).toEqual(
      [...ROUND_MINUTES, LAST_MINUTES].map(
        (minutes) =>
          `DTSTART:${stamp(new Date(from.getTime() + minutes * 60_000))}`,
      ),
    );
    expect(all).toContain("SUMMARY:Calendar alert 1");
    expect(all).toContain(`X-WR-CALNAME:${CALENDAR_NAME}`);
  });

  it("gives every event an alarm that goes off as the event starts", () => {
    const all = lines(file);
    const alarm = all.slice(
      all.indexOf("BEGIN:VALARM"),
      all.indexOf("END:VALARM"),
    );
    expect(alarm).toContain("ACTION:DISPLAY");
    expect(alarm).toContain("TRIGGER:PT0S");
    // The alarm sits inside the event, which is what the standard asks.
    expect(all.indexOf("END:VALARM")).toBeLessThan(all.indexOf("END:VEVENT"));
    const count = (text) => all.filter((line) => line === text).length;
    expect(count("BEGIN:VALARM")).toBe(count("BEGIN:VEVENT"));
  });

  it("stamps the last alert with the moment this copy was made", () => {
    const all = lines(feedFile({ from, timeZone: NEW_YORK, now: later }));
    expect(all).toContain("SUMMARY:Last calendar alert\\, copy from 5:02 PM");
  });

  it("keeps the same event ids from one copy to the next, so alerts are not doubled", () => {
    const ids = (text) => lines(text).filter((line) => line.startsWith("UID:"));
    expect(ids(feedFile({ from, timeZone: NEW_YORK, now: later }))).toEqual(
      ids(file),
    );
    expect(new Set(ids(file)).size).toBe(ROUND_MINUTES.length + 1);
  });

  it("ends every line the way calendar apps expect and keeps lines short", () => {
    expect(file.endsWith("\r\n")).toBe(true);
    for (const line of file.trimEnd().split("\r\n"))
      expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
