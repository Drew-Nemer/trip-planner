import { describe, expect, it } from "vitest";
import { nearTrips } from "./near-trips";

const trip = (id: string, start_date: string, end_date = start_date) => ({
  id,
  name: id,
  start_date,
  end_date,
});
const trips = [
  trip("spring", "2026-04-01"),
  trip("fall", "2026-10-01"),
  trip("now", "2026-12-27", "2026-12-30"),
  trip("vermont", "2027-01-01"),
  trip("lisbon", "2027-04-10"),
];
const ids = (openId: string, today: string | null) =>
  nearTrips(trips, openId, today).map(({ id }) => id);

describe("nearTrips", () => {
  it("lists the open trip first, then what is on or coming up", () => {
    expect(ids("vermont", "2026-12-28")).toEqual(["vermont", "now", "lisbon"]);
    expect(ids("spring", "2026-12-28")).toEqual(["spring", "now", "vermont"]);
  });

  it("falls back to the most recent past trips", () => {
    expect(ids("lisbon", "2027-06-01")).toEqual(["lisbon", "vermont", "now"]);
  });

  it("still lists trips before the date is known", () => {
    expect(ids("vermont", null)).toHaveLength(3);
  });
});
