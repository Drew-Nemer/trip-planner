import { describe, expect, it } from "vitest";
import { weatherSoon } from "./soon";

const NOW = "2027-01-02T14:20";

/** The hours after 2 PM, each written as chance, code and degrees. */
function hoursFrom(
  start: string,
  list: [chance: number | null, code: number, degrees?: number][],
) {
  const day = start.slice(0, 10);
  const from = Number(start.slice(11, 13));
  const falling: Record<string, { chance: number | null; code: number }> = {};
  const hours: Record<string, number> = {};
  list.forEach(([chance, code, degrees], index) => {
    const total = from + 1 + index;
    const next = total >= 24 ? "2027-01-03" : day;
    const key = `${next}T${String(total % 24).padStart(2, "0")}`;
    falling[key] = { chance, code };
    if (degrees !== undefined) hours[key] = degrees;
  });
  return { falling, hours, fahrenheit: true };
}

describe("weatherSoon", () => {
  it("says nothing on a dry afternoon", () => {
    const dry = hoursFrom(NOW, [
      [0, 1],
      [5, 2],
      [10, 3],
      [39, 3],
      [0, 3],
    ]);
    expect(weatherSoon(dry, NOW)).toBeNull();
  });

  it("names the hour rain starts, which is the hour before its stamp", () => {
    const rain = hoursFrom(NOW, [
      [5, 3, 50],
      [10, 3, 50],
      [80, 61, 49],
      [90, 63, 48],
    ]);
    expect(weatherSoon(rain, NOW)).toEqual({
      kind: "rain",
      likely: true,
      code: 61,
      text: "Rain likely from 4 PM",
      detail: null,
    });
  });

  it("calls a chance under seventy in a hundred possible", () => {
    const maybe = hoursFrom(NOW, [
      [0, 3, 50],
      [45, 61, 50],
    ]);
    expect(weatherSoon(maybe, NOW)?.text).toBe("Rain possible from 3 PM");
    expect(weatherSoon(maybe, NOW)?.likely).toBe(false);
  });

  it("has its own words for snow", () => {
    const snow = hoursFrom(NOW, [
      [10, 3, 30],
      [85, 73, 28],
    ]);
    expect(weatherSoon(snow, NOW)).toMatchObject({
      kind: "snow",
      text: "Snow likely from 3 PM",
      detail: "Getting there may take longer.",
    });
  });

  it("warns of ice for freezing rain, and for rain at or below freezing", () => {
    const freezing = hoursFrom(NOW, [
      [0, 3, 34],
      [75, 66, 33],
    ]);
    const cold = hoursFrom(NOW, [
      [0, 3, 34],
      [75, 61, 32],
    ]);
    for (const forecast of [freezing, cold]) {
      expect(weatherSoon(forecast, NOW)).toMatchObject({
        kind: "ice",
        text: "Freezing rain likely from 3 PM",
        detail: "Roads and steps may be icy.",
      });
    }
  });

  it("goes by the cold when the hour does not say what falls", () => {
    expect(weatherSoon(hoursFrom(NOW, [[50, 3, 25]]), NOW)?.kind).toBe("snow");
    expect(weatherSoon(hoursFrom(NOW, [[50, 3, 45]]), NOW)?.kind).toBe("rain");
    const celsius = { ...hoursFrom(NOW, [[50, 3, 1]]), fahrenheit: false };
    expect(weatherSoon(celsius, NOW)?.kind).toBe("rain");
  });

  it("names the worst of what is coming, with its own hour", () => {
    const mixed = hoursFrom(NOW, [
      [80, 73, 32],
      [80, 73, 32],
      [80, 67, 33],
    ]);
    expect(weatherSoon(mixed, NOW)?.text).toBe(
      "Freezing rain likely from 4 PM",
    );
  });

  it("names a thunderstorm whatever its chance", () => {
    const storm = hoursFrom(NOW, [
      [0, 3, 70],
      [20, 95, 70],
    ]);
    expect(weatherSoon(storm, NOW)?.text).toBe(
      "Thunderstorms possible from 3 PM",
    );
  });

  it("says when it lets up once it has started", () => {
    const passing = hoursFrom(NOW, [
      [90, 73, 28],
      [80, 73, 28],
      [10, 3, 27],
    ]);
    expect(weatherSoon(passing, NOW)?.text).toBe(
      "Snow likely until about 4 PM",
    );
    const staying = hoursFrom(NOW, Array(6).fill([90, 73, 28]));
    expect(weatherSoon(staying, NOW)?.text).toBe(
      "Snow likely for the next few hours",
    );
  });

  it("looks six hours ahead and no further, over midnight too", () => {
    const late = hoursFrom(NOW, [...Array(6).fill([0, 3, 30]), [90, 73, 28]]);
    expect(weatherSoon(late, NOW)).toBeNull();
    const night = "2027-01-02T22:05";
    const snow = hoursFrom(night, [
      [0, 3, 30],
      [0, 3, 30],
      [90, 73, 28],
    ]);
    expect(weatherSoon(snow, night)?.text).toBe("Snow likely from 12 AM");
  });

  it("says nothing without a forecast, or with one saved before it had hours", () => {
    expect(weatherSoon(null, NOW)).toBeNull();
    expect(weatherSoon({ hours: {}, fahrenheit: true }, NOW)).toBeNull();
    expect(weatherSoon({ hours: {}, falling: {} }, NOW)).toBeNull();
  });
});
