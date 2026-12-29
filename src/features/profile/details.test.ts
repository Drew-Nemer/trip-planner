import { describe, expect, it } from "vitest";
import { detailFacts, pastTrips, readBirthYear } from "./details";

describe("detailFacts", () => {
  it("says nothing about a person who has given no details", () => {
    expect(detailFacts({ birth_year: null, sex: null })).toEqual([]);
  });

  it("lists what is known, year of birth first", () => {
    expect(detailFacts({ birth_year: 1992, sex: "female" })).toEqual([
      "Born 1992",
      "Female",
    ]);
    expect(detailFacts({ birth_year: null, sex: "other" })).toEqual([
      "Another",
    ]);
  });

  it("reads a person saved before the details existed", () => {
    // An older row comes back without the two columns at all.
    expect(detailFacts({} as { birth_year: null; sex: null })).toEqual([]);
  });
});

describe("readBirthYear", () => {
  it("reads a year, and nothing typed as nothing known", () => {
    expect(readBirthYear(" 1992 ", 2026)).toBe(1992);
    expect(readBirthYear(" ", 2026)).toBeNull();
  });

  it("refuses a slip of the thumb", () => {
    for (const typed of ["192", "2027", "19.5", "abcd"]) {
      expect(readBirthYear(typed, 2026)).toBeUndefined();
    }
  });
});

describe("pastTrips", () => {
  const trip = (name: string, start_date: string, end_date: string) => ({
    name,
    start_date,
    end_date,
  });
  const trips = [
    trip("Summer", "2026-07-01", "2026-07-08"),
    trip("Stowe", "2027-01-01", "2027-01-03"),
    trip("Fall", "2026-10-09", "2026-10-11"),
  ];

  it("keeps only trips that have ended, most recent first", () => {
    expect(pastTrips(trips, "2026-12-28").map((t) => t.name)).toEqual([
      "Fall",
      "Summer",
    ]);
  });

  it("does not call a trip past on its last day", () => {
    expect(pastTrips(trips, "2027-01-03").map((t) => t.name)).toEqual([
      "Fall",
      "Summer",
    ]);
    expect(pastTrips(trips, "2027-01-04").map((t) => t.name)).toEqual([
      "Stowe",
      "Fall",
      "Summer",
    ]);
  });

  it("is empty before the first trip is over", () => {
    expect(pastTrips(trips, "2026-07-08")).toEqual([]);
  });
});
