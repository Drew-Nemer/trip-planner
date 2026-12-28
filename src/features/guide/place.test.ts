import { describe, expect, it } from "vitest";
import { areaHref, placeOf } from "./place";

const KEY = "k".repeat(32);
const TRIP = "8e22aeb9-dcc4-4712-845d-fdb77f4ef3d2";

describe("placeOf", () => {
  it("knows each area of a trip from its address", () => {
    for (const area of [
      "overview",
      "plan",
      "outfits",
      "packing",
      "todos",
    ] as const) {
      expect(placeOf(areaHref(area, KEY, TRIP))).toEqual({
        spaceKey: KEY,
        tripId: TRIP,
        area,
      });
    }
  });

  it("counts the calendar as part of the plan", () => {
    expect(placeOf(`/s/${KEY}/t/${TRIP}/schedule`)?.area).toBe("plan");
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
