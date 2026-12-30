import { describe, expect, it } from "vitest";
import { DAWN, inkOn, isDark, skyAt, skyBetween } from "./colors";
import { type SkyPlace, sunTimes, USUAL_SUN } from "./sun";

const STOWE: SkyPlace = {
  latitude: 44.4654,
  longitude: -72.6874,
  timezone: "America/New_York",
};
const at = (clock: string) =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3));

describe("sunrise and sunset", () => {
  const near = (place: SkyPlace, day: string, rise: string, set: string) => {
    const sun = sunTimes(place, day);
    expect(Math.abs(sun.rise - at(rise))).toBeLessThanOrEqual(4);
    expect(Math.abs(sun.set - at(set))).toBeLessThanOrEqual(4);
  };

  it("knows a winter day in Vermont", () => {
    near(STOWE, "2027-01-02", "07:27", "16:23");
  });

  it("follows the clocks in summer", () => {
    near(STOWE, "2027-06-21", "05:06", "20:39");
  });

  it("works south of the equator and east of Greenwich", () => {
    near(
      { latitude: -33.87, longitude: 151.21, timezone: "Australia/Sydney" },
      "2027-01-02",
      "05:48",
      "20:10",
    );
  });

  it("falls back where the sun does not set, or the place is unknown", () => {
    expect(
      sunTimes(
        { latitude: 69.65, longitude: 18.96, timezone: "Europe/Oslo" },
        "2027-06-21",
      ),
    ).toEqual(USUAL_SUN);
    expect(sunTimes(null, "2027-01-02")).toEqual(USUAL_SUN);
    expect(sunTimes({ ...STOWE, timezone: "Nowhere" }, "2027-01-02")).toEqual(
      USUAL_SUN,
    );
  });
});

describe("the sky", () => {
  const sun = { rise: at("07:28"), set: at("16:24") };

  it("takes its colors from the time", () => {
    expect(skyAt(sun, sun.rise - 60)).toBe(DAWN);
    expect(skyAt(sun, at("12:00"))).toBe("#bcd8e8");
    expect(skyAt(sun, sun.set)).toBe("#e8a090");
    expect(skyAt(sun, 24 * 60)).toBe("#24255c");
    expect(skyAt(sun, 0)).toBe("#24255c");
  });

  it("puts each color where its time falls", () => {
    expect(skyBetween(sun, at("12:00"), at("16:24"))).toBe(
      "linear-gradient(#bcd8e8 0%, #c4dce8 68.2%, #e6dfd2 77.3%, #f6cfa8 88.6%, #e8a090 100%)",
    );
    expect(skyBetween(sun, at("12:00"), at("12:00"))).toBe("#bcd8e8");
  });

  it("keeps its colors in order on the shortest and the longest day", () => {
    for (const day of [
      { rise: at("10:20"), set: at("14:30") },
      { rise: at("03:10"), set: at("23:10") },
    ]) {
      const places = [
        ...skyBetween(day, 0, 24 * 60).matchAll(/([\d.]+)%/g),
      ].map((match) => Number(match[1]));
      expect(places).toEqual([...places].sort((a, b) => a - b));
    }
  });

  it("writes in ink by day and in white by night", () => {
    expect(inkOn(sun, sun.rise - 60, sun.rise)).toBe("ink");
    expect(inkOn(sun, at("09:00"), sun.set)).toBe("ink");
    expect(inkOn(sun, at("18:30"), at("19:10"))).toBe("white");
    expect(inkOn(sun, at("04:00"), at("04:30"))).toBe("white");
  });

  it("asks for something behind words on the band after sunset", () => {
    expect(inkOn(sun, sun.set + 10, sun.set + 20)).toBe("frost");
    expect(inkOn(sun, at("15:00"), at("18:30"))).toBe("frost");
  });

  it("knows when it is dark", () => {
    expect(isDark(sun, at("12:00"))).toBe(false);
    expect(isDark(sun, at("19:30"))).toBe(true);
  });
});
