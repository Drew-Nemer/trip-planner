import { describe, expect, it } from "vitest";
import { asName, placeIn } from "./place";

describe("placeIn", () => {
  it.each([
    ["Stowe", "Stowe"],
    ["Stowe, VT", "Stowe, VT"],
    ["Stowe, Vermont, USA", "Stowe, Vermont, USA"],
    // What they will do there is for the trip's name, not for the map.
    ["Stowe, skiing", "Stowe"],
    ["Stowe, VT, ski weekend", "Stowe, VT"],
    ["Skiing in Stowe", "Stowe"],
    ["Beach week in Maine", "Maine"],
    ["Weekend in New York, museums", "New York"],
    // Places whose own names have such words in them.
    ["Miami Beach", "Miami Beach"],
    ["Lake Placid, NY", "Lake Placid, NY"],
    ["Stratford-upon-Avon", "Stratford-upon-Avon"],
    ["Beijing", "Beijing"],
    ["Reading, UK", "Reading, UK"],
    ["  Portland ,  Maine ", "Portland, Maine"],
  ])("reads %j as %j", (typed, place) => {
    expect(placeIn(typed)).toBe(place);
  });

  it("keeps what was typed when nothing in it looks like a place", () => {
    expect(placeIn("Ski weekend")).toBe("Ski weekend");
  });
});

describe("asName", () => {
  it("starts large, however quickly it was typed", () => {
    expect(asName("paris")).toBe("Paris");
    expect(asName(" örebro, skiing ")).toBe("Örebro, skiing");
  });

  it("leaves the rest as typed", () => {
    expect(asName("Stowe, VT")).toBe("Stowe, VT");
    expect(asName("3 days in Rome")).toBe("3 days in Rome");
    expect(asName("")).toBe("");
  });
});
