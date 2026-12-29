import { describe, expect, it } from "vitest";
import { readLeft, tripToOpen, whereToReopen } from "./reopen";

const HOME = "/s/our-key";
const DAY = `${HOME}/t/vermont/board?days=1&day=2027-01-02`;
const at = (hour: number, minute = 0, date = 2) =>
  new Date(2027, 0, date, hour, minute).getTime();

describe("starting the app again", () => {
  it("goes back to the page that was open a while ago", () => {
    expect(whereToReopen({ href: DAY, at: at(14) }, at(14, 25), HOME)).toBe(
      DAY,
    );
    expect(whereToReopen({ href: DAY, at: at(14) }, at(19, 59), HOME)).toBe(
      DAY,
    );
  });

  it("starts afresh after six hours, on another date or with a wrong clock", () => {
    expect(whereToReopen({ href: DAY, at: at(8) }, at(14, 1), HOME)).toBeNull();
    expect(
      whereToReopen({ href: DAY, at: at(23) }, at(0, 30, 3), HOME),
    ).toBeNull();
    expect(whereToReopen({ href: DAY, at: at(15) }, at(14), HOME)).toBeNull();
  });

  it("opens only a trip of this household", () => {
    const now = at(14);
    for (const href of [
      HOME,
      `${HOME}/profile`,
      "/s/another/t/vermont/board",
      "/s/our-key-2/t/vermont/board",
      "https://example.com/s/our-key/t/vermont",
    ]) {
      expect(whereToReopen({ href, at: now }, now, HOME), href).toBeNull();
    }
    expect(whereToReopen(null, now, HOME)).toBeNull();
  });

  it("reads only what it wrote", () => {
    expect(readLeft(JSON.stringify({ href: DAY, at: 5 }))).toEqual({
      href: DAY,
      at: 5,
    });
    for (const text of [null, "", "null", "{", '{"href":1,"at":2}', '"x"']) {
      expect(readLeft(text)).toBeNull();
    }
  });
});

describe("starting the app afresh", () => {
  const trip = (id: string, start_date: string, end_date: string) => ({
    id,
    start_date,
    end_date,
  });
  const past = trip("past", "2026-10-02", "2026-10-05");
  const winter = trip("winter", "2027-01-01", "2027-01-03");
  const summer = trip("summer", "2027-06-12", "2027-06-19");

  it("opens the trip under way, whatever else is planned", () => {
    expect(tripToOpen([past, winter, summer], "2027-01-03")).toBe(winter);
  });

  it("opens the only trip still to come", () => {
    expect(tripToOpen([past, winter], "2026-12-28")).toBe(winter);
  });

  it("leaves the choice to the list when there is one", () => {
    expect(tripToOpen([winter, summer], "2026-12-28")).toBeNull();
    expect(tripToOpen([past], "2026-12-28")).toBeNull();
    expect(tripToOpen([], "2026-12-28")).toBeNull();
  });
});
