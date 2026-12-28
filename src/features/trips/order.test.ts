import { describe, expect, it } from "vitest";
import { sortTrips } from "./order";

const trip = (name: string, end_date: string) => ({ name, end_date });
const spring = trip("Spring visit", "2026-04-04");
const fall = trip("Fall weekend", "2026-10-11");
const city = trip("City break", "2026-12-29");
const snow = trip("Snow weekend", "2027-01-03");
const all = [spring, fall, city, snow];

describe("sortTrips", () => {
  it("puts the trip under way first and the past ones apart, latest first", () => {
    expect(sortTrips(all, "2026-12-28")).toEqual({
      next: city,
      later: [snow],
      past: [fall, spring],
    });
  });

  it("keeps a trip current through its last day", () => {
    expect(sortTrips(all, "2026-12-29").next).toBe(city);
    expect(sortTrips(all, "2026-12-30").next).toBe(snow);
  });

  it("has no next trip once every trip is over", () => {
    expect(sortTrips(all, "2027-02-01")).toEqual({
      next: undefined,
      later: [],
      past: [snow, city, fall, spring],
    });
  });

  it("calls nothing past while the day is unknown", () => {
    expect(sortTrips(all, null).past).toEqual([]);
  });
});
