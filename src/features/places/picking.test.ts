import { describe, expect, it } from "vitest";
import type { KnownPlace } from "./known";
import { addressOf, isAt, placeMeant, placesFor } from "./picking";

const lodge: KnownPlace = {
  kind: "stay",
  name: "Pine Lodge",
  detail: "1 Mountain Rd, Stowe",
  choice: { goes_to: "stay", location: null },
};
const home: KnownPlace = {
  kind: "home",
  name: "Home",
  detail: "12 Grove St, New York",
  choice: { goes_to: "home", location: null },
};
const used = (name: string, detail: string): KnownPlace => ({
  kind: "used",
  name,
  detail,
  choice: { goes_to: null, location: `${name}, ${detail}` },
});
const cafe = used("Café Élan", "3 Main St, Stowe");
const places = [lodge, home, cafe, ...["A", "B", "C"].map((n) => used(n, "x"))];

describe("placeMeant", () => {
  it("links every way of saying the hotel to where they sleep", () => {
    for (const words of ["hotel", "back to hotel", "Return to the lodge"]) {
      expect(placeMeant(words, places)).toBe(lodge);
    }
    expect(placeMeant("back home", places)).toBe(home);
  });

  it("knows a place by its name or address, however it is typed", () => {
    expect(placeMeant("cafe elan", places)).toBe(cafe);
    expect(placeMeant("pine lodge", places)).toBe(lodge);
    expect(placeMeant("12 grove st, new york", places)).toBe(home);
  });

  it("leaves a new place alone, and a hotel there is none of", () => {
    expect(placeMeant("Hen of the Wood", places)).toBeNull();
    expect(placeMeant("hotel", [home])).toBeNull();
    expect(placeMeant("", places)).toBeNull();
  });
});

describe("placesFor", () => {
  it("offers the nearest few before anything is typed", () => {
    expect(placesFor("", places)).toHaveLength(5);
    expect(placesFor("  ", places)[0]).toBe(lodge);
  });

  it("keeps the ones that fit, by the start of any word", () => {
    expect(placesFor("main", places)).toEqual([cafe]);
    expect(placesFor("main st", places)).toEqual([cafe]);
    expect(placesFor("hotel", places)).toEqual([lodge]);
    expect(placesFor("Hen", places)).toEqual([]);
  });
});

describe("isAt", () => {
  it("goes by the stay, whatever its address says", () => {
    const there = {
      goes_to: "stay",
      location: "1 Mountain Rd, Stowe",
    } as const;
    expect(isAt(lodge, there)).toBe(true);
    expect(isAt(home, there)).toBe(false);
    expect(isAt(cafe, { goes_to: null, location: null })).toBe(false);
  });
});

describe("addressOf", () => {
  it("says the name once", () => {
    const address = "16 Main Street, Stowe, VT";
    expect(addressOf({ name: "Hen House", address })).toBe(
      "Hen House, 16 Main Street, Stowe, VT",
    );
    expect(addressOf({ name: "16 Main Street", address })).toBe(address);
  });
});
