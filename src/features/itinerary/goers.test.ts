import { describe, expect, it } from "vitest";
import { apart, goersByLooks, goersIn } from "./goers";

describe("apart", () => {
  it("is only sure when both are known and share nobody", () => {
    expect(apart(["maya"], ["june"])).toBe(true);
    expect(apart(["maya", "june"], ["june"])).toBe(false);
    expect(apart(null, ["june"])).toBe(false);
    expect(apart(null, null)).toBe(false);
    expect(apart([], ["june"])).toBe(false);
  });
});

describe("goersByLooks", () => {
  const goersOf = goersByLooks([
    { person_id: "maya", plans: [{ id: "shops" }, { id: "dinner" }] },
    { person_id: "june", plans: [{ id: "museum" }, { id: "dinner" }] },
    { person_id: null, plans: [{ id: "museum" }] },
  ]);

  it("reads who goes from whose looks are picked", () => {
    expect(goersOf({ id: "shops" })).toEqual(["maya"]);
    expect(goersOf({ id: "dinner" })).toEqual(["maya", "june"]);
  });

  it("takes everyone for a plan with no look, or with one that is nobody's", () => {
    expect(goersOf({ id: "breakfast" })).toBeNull();
    expect(goersOf({ id: "museum" })).toBeNull();
  });
});

describe("goersIn", () => {
  const people = [
    { id: "maya", name: "Maya" },
    { id: "june", name: "June" },
  ];
  const goersOf = goersIn(people, [
    { person_id: "june", plans: [{ id: "shops" }] },
  ]);

  it("goes by who was picked, then by the name in front, then by the looks", () => {
    const shops = { id: "shops", title: "Maya: shops", goers: null };
    expect(goersOf({ ...shops, goers: ["maya", "june"] })).toEqual([
      "maya",
      "june",
    ]);
    expect(goersOf(shops)).toEqual(["maya"]);
    expect(goersOf({ ...shops, title: "Shops" })).toEqual(["june"]);
    expect(goersOf({ id: "lunch", title: "Lunch", goers: null })).toBeNull();
  });
});
