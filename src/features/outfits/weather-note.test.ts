import { describe, expect, it } from "vitest";
import type { Slot } from "./garments";
import { airFor, weatherNote } from "./weather-note";

const forecast = {
  fahrenheit: true,
  days: {
    "2027-01-01": { code: 0, high: 30, low: 12, wet: 10 },
    "2027-01-02": { code: 73, high: 26, low: 13, wet: 80 },
    "2027-07-04": { code: 0, high: 88, low: 70, wet: 0 },
  },
  hours: { "2027-01-01T19": 22, "2027-01-02T09": 15, "2027-07-04T13": 86 },
};
const dinner = { title: "Dinner", day: "2027-01-01", start_time: "19:00" };
const none = { day: null, time_of_day: null };
const wearing = (...slots: Slot[]) => new Set(slots);

describe("weatherNote", () => {
  it("gives the temperature at the time of the plan", () => {
    expect(
      weatherNote(forecast, none, [dinner], wearing("top", "layer")),
    ).toEqual({
      code: 0,
      forecast: "22° for Dinner, Fri, Jan 1",
      nudge: null,
    });
  });

  it("points out a cold plan with nothing over the outfit", () => {
    expect(weatherNote(forecast, none, [dinner], wearing("top"))?.nudge).toBe(
      "Nothing warm goes over this yet.",
    );
  });

  it("dresses for the coldest of several plans, and names the wet one", () => {
    const brunch = { title: "Brunch", day: "2027-01-02", start_time: "09:00" };
    const note = weatherNote(forecast, none, [dinner, brunch], wearing("top"));
    expect(note?.forecast).toBe(
      "15° for Brunch, Sat, Jan 2, 80% chance of rain or snow",
    );
  });

  it("uses the day's range when the plan has no time", () => {
    const hike = { title: "Hike", day: "2027-01-01", start_time: null };
    expect(
      weatherNote(forecast, none, [hike], wearing("layer"))?.forecast,
    ).toBe("Fri, Jan 1: high 30°, low 12°");
  });

  it("falls back to the outfit's own day and time of day", () => {
    const outfit = { day: "2027-01-01", time_of_day: "evening" as const };
    expect(weatherNote(forecast, outfit, [], wearing("dress"))?.forecast).toBe(
      "22°, Fri, Jan 1",
    );
    const between = { ...none, day: "2027-01-02", day_place: 9.5 * 60 };
    expect(weatherNote(forecast, between, [], wearing("dress"))?.forecast).toBe(
      "15°, Sat, Jan 2, 80% chance of rain or snow",
    );
  });

  it("says a layer may be too warm on a hot day", () => {
    const picnic = { title: "Picnic", day: "2027-07-04", start_time: "13:00" };
    expect(
      weatherNote(forecast, none, [picnic], wearing("top", "layer"))?.nudge,
    ).toBe("The layer may be too warm for this.");
  });

  it("points out a day that swings with no layer to take off", () => {
    const spring = {
      ...forecast,
      days: { "2027-04-10": { code: 1, high: 75, low: 54, wet: 0 } },
    };
    const walk = { title: "Walk", day: "2027-04-10", start_time: null };
    expect(weatherNote(spring, none, [walk], wearing("top"))?.nudge).toBe(
      "A 21° swing while this is on, and no layer to take off.",
    );
  });

  it("never calls the layer too warm on a day that swings", () => {
    const spring = {
      ...forecast,
      days: { "2027-04-10": { code: 1, high: 82, low: 60, wet: 0 } },
    };
    const walk = { title: "Walk", day: "2027-04-10", start_time: null };
    expect(
      weatherNote(spring, none, [walk], wearing("top", "layer"))?.nudge,
    ).toBeNull();
  });

  it("leaves a swing alone when even the cool end is warm", () => {
    const beach = { title: "Beach", day: "2027-07-04", start_time: null };
    expect(
      weatherNote(forecast, none, [beach], wearing("top"))?.nudge,
    ).toBeNull();
    expect(
      weatherNote(forecast, none, [beach], wearing("top", "layer"))?.nudge,
    ).toBe("The layer may be too warm for this.");
  });

  it("sees no swing in a single hour", () => {
    const spring = {
      ...forecast,
      days: { "2027-04-10": { code: 1, high: 75, low: 54, wet: 0 } },
      hours: { "2027-04-10T13": 72 },
    };
    const lunch = { title: "Lunch", day: "2027-04-10", start_time: "13:00" };
    expect(
      weatherNote(spring, none, [lunch], wearing("top"))?.nudge,
    ).toBeNull();
  });

  it("reads Celsius as Celsius", () => {
    const metric = { ...forecast, fahrenheit: false };
    // 22°C is mild: no coat needed.
    expect(
      weatherNote(metric, none, [dinner], wearing("top"))?.nudge,
    ).toBeNull();
  });

  it("does not nag an outfit with nothing on it yet", () => {
    expect(weatherNote(forecast, none, [dinner], wearing())?.nudge).toBeNull();
  });

  it("says nothing beyond the forecast or with no day", () => {
    const later = { title: "Gala", day: "2027-03-01", start_time: "19:00" };
    expect(weatherNote(forecast, none, [later], wearing("top"))).toBeNull();
    expect(weatherNote(forecast, none, [], wearing("top"))).toBeNull();
  });
});

describe("airFor", () => {
  it("is the air at the time of the first plan", () => {
    expect(airFor(forecast, none, [dinner])).toEqual({
      degrees: 22,
      feels: "cold",
    });
  });

  it("is the day's high when there is no time", () => {
    const outfit = { day: "2027-07-04", time_of_day: null };
    expect(airFor(forecast, outfit, [])).toEqual({ degrees: 88, feels: "hot" });
  });

  it("is not known beyond the forecast, or without a unit", () => {
    const later = { day: "2027-09-01", time_of_day: null };
    expect(airFor(forecast, later, [])).toBeNull();
    expect(
      airFor({ ...forecast, fahrenheit: undefined }, none, [dinner]),
    ).toBeNull();
  });
});
