import { describe, expect, it } from "vitest";
import { sameTimeBefore, usualOf } from "./usual";

describe("sameTimeBefore", () => {
  it("goes back a year for a trip that is weeks away", () => {
    expect(
      sameTimeBefore({ from: "2027-06-12", to: "2027-06-19" }, "2026-12-28"),
    ).toEqual({ from: "2026-06-06", to: "2026-06-27" });
  });

  it("goes back until the records have all of the days", () => {
    // A year before is this very week, which is not on record yet.
    expect(
      sameTimeBefore({ from: "2027-12-28", to: "2027-12-30" }, "2026-12-28"),
    ).toEqual({ from: "2025-12-23", to: "2026-01-08" });
  });

  it("takes the trip's own year when it is over", () => {
    expect(
      sameTimeBefore({ from: "2026-06-12", to: "2026-06-14" }, "2026-12-28"),
    ).toEqual({ from: "2026-06-05", to: "2026-06-21" });
  });
});

describe("usualOf", () => {
  const days = <T>(value: T) => Array.from({ length: 10 }, () => value);

  it("averages the days and counts the wet ones", () => {
    expect(
      usualOf(
        {
          temperature_2m_min: [10, 20, ...days(15)],
          temperature_2m_max: days(29.6),
          rain_sum: [0.2, 4, 0, 0],
          snowfall_sum: [0, 3, 1, 0],
        },
        true,
      ),
    ).toEqual({ low: 15, high: 30, fahrenheit: true, rainy: 0.25, snowy: 0.5 });
  });

  it("skips days with nothing on record", () => {
    const usual = usualOf(
      {
        temperature_2m_min: [null, ...days(12)],
        temperature_2m_max: [null, ...days(20)],
        rain_sum: [null, 0, 2],
        snowfall_sum: days(null),
      },
      false,
    );
    expect(usual).toMatchObject({ low: 12, rainy: 0.5, snowy: 0 });
  });

  it("says nothing without records", () => {
    const none = days(null);
    expect(
      usualOf(
        {
          temperature_2m_min: none,
          temperature_2m_max: none,
          rain_sum: none,
          snowfall_sum: none,
        },
        true,
      ),
    ).toBeNull();
  });
});
