import { describe, expect, it } from "vitest";
import { isThePlace, momentOf } from "./zone";

const iso = (day: string, clock: string, zone: string) =>
  momentOf(day, clock, zone)?.toISOString();

describe("momentOf", () => {
  it("reads a clock where the plan is", () => {
    expect(iso("2027-01-02", "18:15", "America/New_York")).toBe(
      "2027-01-02T23:15:00.000Z",
    );
    expect(iso("2027-01-02", "18:15:00", "Europe/Berlin")).toBe(
      "2027-01-02T17:15:00.000Z",
    );
  });

  it("crosses the date line", () => {
    expect(iso("2027-01-02", "08:00", "Pacific/Auckland")).toBe(
      "2027-01-01T19:00:00.000Z",
    );
  });

  it("is right on the days the clocks change", () => {
    expect(iso("2027-03-14", "01:30", "America/New_York")).toBe(
      "2027-03-14T06:30:00.000Z",
    );
    expect(iso("2027-03-14", "03:30", "America/New_York")).toBe(
      "2027-03-14T07:30:00.000Z",
    );
    expect(iso("2027-11-07", "08:00", "America/New_York")).toBe(
      "2027-11-07T13:00:00.000Z",
    );
  });

  it("does not guess for a zone nobody knows", () => {
    expect(momentOf("2027-01-02", "18:15", "Stowe")).toBeNull();
  });
});

describe("isThePlace", () => {
  const illinois = { lat: 40.29, lon: -90.43 };
  const england = { lat: 53.48, lon: -2.24 };
  const stowe = { lat: 44.47, lon: -72.69 };
  const inStowe = { lat: 44.5, lon: -72.75 };
  const newYork = { lat: 40.75, lon: -73.99 };

  it("does not take a state for a village of that name far away", () => {
    expect(
      isThePlace("Vermont", illinois, { isCertain: false, plans: [inStowe] }),
    ).toBe(false);
    expect(
      isThePlace("Vermont", illinois, { isCertain: false, plans: [] }),
    ).toBe(false);
  });

  it("goes by the plans before a big town of the same name", () => {
    const newHampshire = { lat: 42.99, lon: -71.46 };
    expect(
      isThePlace("Manchester", england, {
        isCertain: true,
        plans: [newHampshire],
      }),
    ).toBe(false);
    expect(
      isThePlace("Manchester", england, { isCertain: true, plans: [] }),
    ).toBe(true);
  });

  it("knows a place by its plans, or by its state", () => {
    expect(
      isThePlace("Stowe", stowe, { isCertain: false, plans: [inStowe] }),
    ).toBe(true);
    expect(
      isThePlace("Stowe, VT", stowe, { isCertain: true, plans: [newYork] }),
    ).toBe(true);
  });
});
