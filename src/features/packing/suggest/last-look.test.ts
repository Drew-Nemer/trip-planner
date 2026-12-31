import { describe, expect, it } from "vitest";
import { nameKey } from "../words";
import { HARDEST, hasOthers, inPlaces, lastLook } from "./last-look";
import type { Suggestion } from "./suggest";
import { THINGS } from "./things";

const idea = (name: string, more: Partial<Suggestion> = {}): Suggestion => ({
  name,
  quantity: 1,
  why: null,
  group: "everyday",
  shared: false,
  often: null,
  isExtra: false,
  typed: name,
  ...more,
});
const names = (some: Suggestion[]) => some.map(({ name }) => name);

describe("lastLook", () => {
  it("begins with what is hardest to do without, in that order", () => {
    const found = [
      "Socks",
      "Toothbrush",
      "Snacks",
      "Medication",
      "Driver's license",
    ].map((name) => idea(name));
    expect(names(lastLook(found, [{ name: "Jeans" }])).slice(0, 3)).toEqual([
      "Driver's license",
      "Medication",
      "Toothbrush",
    ]);
  });

  it("goes on with one of each kind that nothing is on the list from", () => {
    const found = ["T-shirts", "Shampoo", "Boots", "Belt", "Sneakers"].map(
      (name) => idea(name),
    );
    expect(names(lastLook(found, [{ name: "Jeans" }]))).toEqual([
      "Shampoo",
      "Boots",
      "Belt",
      "T-shirts",
      "Sneakers",
    ]);
  });

  it("leaves out extras, guesses, and more of what is on the list", () => {
    const found = [
      idea("Floss", { isExtra: true }),
      idea("Mascara", { often: "women" }),
      idea("Socks", { quantity: 9, typed: "9 Socks" }),
      idea("Pajamas"),
    ];
    expect(names(lastLook(found, [{ name: "socks" }]))).toEqual(["Pajamas"]);
  });

  it("only names things that can be suggested", () => {
    const known = THINGS.map(({ name }) => name);
    expect(HARDEST.filter((name) => !known.includes(name))).toEqual([]);
  });
});

describe("inPlaces", () => {
  const best = ["License", "Medication", "Toothbrush", "Blocks", "Socks"];
  const four = best.slice(0, 4);
  const none = new Set<string>();
  const without = (...gone: string[]) =>
    best.filter((name) => !gone.includes(name));

  it("fills four places with the best", () => {
    expect(inPlaces([], best, none)).toEqual(four);
    expect(inPlaces([], ["Socks"], none)).toEqual(["Socks"]);
  });

  it("moves nothing while what was tapped is on its way", () => {
    const tapped = new Set([nameKey("License")]);
    expect(inPlaces(four, without("License"), tapped)).toEqual(four);
    // One that this covers as well leaves its place empty until then.
    expect(inPlaces(four, without("License", "Blocks"), tapped)).toEqual([
      "License",
      "Medication",
      "Toothbrush",
      null,
    ]);
  });

  it("puts the next one where one has left, and the others stay", () => {
    expect(inPlaces(four, without("Medication"), none)).toEqual([
      "License",
      "Socks",
      "Toothbrush",
      "Blocks",
    ]);
    expect(inPlaces(["License", null], ["License"], none)).toEqual(["License"]);
  });

  it("keeps a place that was taken back with Undo", () => {
    const tapped = new Set([nameKey("License")]);
    expect(inPlaces(four, best, tapped)).toEqual(four);
  });

  it("knows of one more idea until she stops tapping", () => {
    let places = inPlaces([], best, none);
    const tapped = new Set<string>();
    let left = best;
    expect(hasOthers(places, left)).toBe(true);
    for (const name of four) {
      tapped.add(nameKey(name));
      left = left.filter((idea) => idea !== name);
      places = inPlaces(places, left, tapped);
      expect(hasOthers(places, left)).toBe(true);
    }
    places = inPlaces(places, left, none);
    expect(places).toEqual(["Socks"]);
    expect(hasOthers(places, left)).toBe(false);
  });
});
