import { describe, expect, it } from "vitest";
import { alreadyThoughtOf, COLD_LIST, coldReason } from "./cold";
import { readyLists } from "./starters";

const day = (low: number, code = 0, wet: number | null = 0) => ({
  code,
  low,
  high: low + 14,
  wet,
});

describe("coldReason", () => {
  it("names the first day of snow and how cold the trip gets", () => {
    expect(
      coldReason({
        fahrenheit: true,
        days: {
          "2027-01-03": day(8, 75, 90),
          "2027-01-01": day(20),
          "2027-01-02": day(12, 73, 80),
        },
      }),
    ).toBe("Snow on Sat, Jan 2, down to 8°");
  });

  it("names the coldest day when it only freezes", () => {
    expect(
      coldReason({
        fahrenheit: true,
        days: { "2027-01-01": day(30), "2027-01-02": day(12) },
      }),
    ).toBe("Down to 12° on Sat, Jan 2");
  });

  it("goes by the place's own unit", () => {
    const days = { "2027-01-01": day(12) };
    expect(coldReason({ fahrenheit: false, days })).toBeNull();
    expect(coldReason({ fahrenheit: true, days })).not.toBeNull();
    expect(
      coldReason({ fahrenheit: false, days: { "2027-01-01": day(-3) } }),
    ).toBe("Down to -3° on Fri, Jan 1");
  });

  it("says nothing about a mild trip, a small chance of snow or no days", () => {
    expect(coldReason({ fahrenheit: true, days: {} })).toBeNull();
    expect(
      coldReason({ fahrenheit: true, days: { "2027-01-01": day(50) } }),
    ).toBeNull();
    expect(
      coldReason({ fahrenheit: true, days: { "2027-01-01": day(35, 71, 20) } }),
    ).toBeNull();
  });

  it("goes by snow alone when an older copy has no unit", () => {
    expect(coldReason({ days: { "2027-01-01": day(12) } })).toBeNull();
    expect(coldReason({ days: { "2027-01-01": day(12, 71, null) } })).toBe(
      "Snow on Fri, Jan 1",
    );
  });
});

describe("alreadyThoughtOf", () => {
  const cold = readyLists(4).kits.find((kit) => kit.key === COLD_LIST);

  it("has a list to offer", () => {
    expect(cold?.offers.length).toBeGreaterThan(5);
  });

  it("takes three of its things, however they are written", () => {
    const names = (...all: string[]) => all.map((name) => ({ name }));
    const offers = cold?.offers ?? [];
    expect(alreadyThoughtOf(offers, names("gloves", "Scarf"))).toBe(false);
    expect(alreadyThoughtOf(offers, names("gloves", "Scarf", "BEANIE"))).toBe(
      true,
    );
  });
});
