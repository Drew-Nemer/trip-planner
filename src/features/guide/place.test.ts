import { describe, expect, it } from "vitest";
import { areaHref, isIn, placeOf, stepHref } from "./place";

const KEY = "k".repeat(32);
const TRIP = "8e22aeb9-dcc4-4712-845d-fdb77f4ef3d2";

describe("placeOf", () => {
  it("knows each area of a trip from its address", () => {
    for (const area of [
      "trip",
      "plan",
      "calendar",
      "outfits",
      "packing",
      "todos",
      "bookings",
      "summary",
      "map",
    ] as const) {
      expect(placeOf(areaHref(area, KEY, TRIP))).toEqual({
        spaceKey: KEY,
        tripId: TRIP,
        area,
      });
    }
  });

  it("has a trip but no area on the dressing screen", () => {
    expect(placeOf(`/s/${KEY}/t/${TRIP}/outfits/abc`)).toEqual({
      spaceKey: KEY,
      tripId: TRIP,
      area: null,
    });
  });

  it("has no trip on the household's own page", () => {
    expect(placeOf(`/s/${KEY}`)).toEqual({
      spaceKey: KEY,
      tripId: null,
      area: null,
    });
  });

  it("is nowhere outside a household", () => {
    expect(placeOf("/")).toBeNull();
  });
});

describe("isIn", () => {
  it("lets a step about the trip stay on the look someone chose", () => {
    for (const look of [
      "trip",
      "plan",
      "calendar",
      "bookings",
      "summary",
      "map",
    ] as const) {
      expect(isIn("trip", look)).toBe(true);
    }
    expect(isIn("trip", "packing")).toBe(false);
    expect(isIn("trip", null)).toBe(false);
  });

  it("goes to the path itself for a step about the path", () => {
    expect(isIn("path", "trip")).toBe(true);
    expect(isIn("path", "calendar")).toBe(false);
    expect(areaHref("path", KEY, TRIP)).toBe(areaHref("trip", KEY, TRIP));
  });

  it("goes to the one screen every other step names", () => {
    expect(isIn("plan", "plan")).toBe(true);
    expect(isIn("plan", "calendar")).toBe(false);
    expect(isIn("calendar", "trip")).toBe(false);
  });
});

describe("stepHref", () => {
  it("opens the shelves for Outfits, and the plain page for the rest", () => {
    expect(stepHref("outfits", KEY, TRIP)).toBe(
      `${areaHref("outfits", KEY, TRIP)}?days=all`,
    );
    expect(stepHref("packing", KEY, TRIP)).toBe(areaHref("packing", KEY, TRIP));
  });
});
