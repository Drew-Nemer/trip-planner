import { describe, expect, it } from "vitest";
import { farBetween, farWords } from "./far";

const LODGE = { lat: 44.4654, lon: -72.6874 };
const RINK = { lat: 44.5, lon: -72.75 };
const NEXT_DOOR = { lat: 44.4655, lon: -72.6873 };

describe("how far it is between two places", () => {
  it("is the length of the road that was looked up", () => {
    const far = farBetween(LODGE, RINK, "shuttle", 8047);
    expect(far?.miles).toBeCloseTo(5, 2);
    expect(far?.guess).toBe(false);
  });

  it("is a guess from the map without a road, and on foot", () => {
    expect(farBetween(LODGE, RINK, "drive")?.guess).toBe(true);
    const walk = farBetween(LODGE, RINK, "walk", 90_000);
    expect(walk?.guess).toBe(true);
    expect(walk?.miles).toBeLessThan(10);
  });

  it("is not said of what goes by rail, air or water", () => {
    for (const mode of ["train", "plane", "ferry"] as const) {
      expect(farBetween(LODGE, RINK, mode)).toBeNull();
    }
  });
});

describe("the words for it", () => {
  const known = (miles: number) => farWords({ miles, guess: false });
  const guess = (miles: number) => farWords({ miles, guess: true });

  it("says a road as people say it", () => {
    expect(known(0.44)).toBe("0.4 miles");
    expect(known(0.97)).toBe("1 mile");
    expect(known(1.26)).toBe("1.3 miles");
    expect(known(18.6)).toBe("19 miles");
    expect(known(212.4)).toBe("212 miles");
  });

  it("rounds a guess so that it does not look measured", () => {
    expect(guess(0.44)).toBe("about 0.4 miles");
    expect(guess(1.26)).toBe("about 1 mile");
    expect(guess(3.4)).toBe("about 3 miles");
    expect(guess(18.6)).toBe("about 20 miles");
    expect(guess(212.4)).toBe("about 210 miles");
  });

  it("says nothing of what is around the corner, or not known", () => {
    expect(known(0.1)).toBeNull();
    expect(farWords(farBetween(LODGE, NEXT_DOOR, "walk"))).toBeNull();
    expect(farWords(null)).toBeNull();
    expect(farWords(undefined)).toBeNull();
  });
});
