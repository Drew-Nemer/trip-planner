import { expect, it } from "vitest";
import { changeOf, isTap, reachOf, tapsOf, withReaches } from "./taps";

const home = { day: "2027-01-02", kind: "home" as const };

it("says a change tap by tap, and puts it together again", () => {
  const change = {
    looked: ["bed" as const, "closet" as const],
    again: ["plug" as const],
    answers: [
      { id: "scarf", as: "in" as const },
      { id: "soap", as: "used_up" as const },
    ],
    packingHome: true,
  };
  const taps = Object.values(tapsOf("trip", home, change));
  expect(taps).toHaveLength(6);
  expect(taps.every(isTap)).toBe(true);
  expect(changeOf(taps)).toEqual(change);
});

it("has one tap for a thing, whatever was said about it before", () => {
  const before = tapsOf("trip", home, { answers: [{ id: "scarf", as: "in" }] });
  const after = tapsOf("trip", home, {
    answers: [{ id: "scarf", as: "left" }],
  });
  expect(Object.keys({ ...before, ...after })).toHaveLength(1);
});

it("doesn't take what is no tap, or from a day it doesn't know", () => {
  const on = { ...home, tripId: "trip" };
  expect(isTap({ ...on, place: "garage", looked: true })).toBe(false);
  expect(isTap({ ...on, itemId: "scarf", as: "lost" })).toBe(false);
  expect(isTap({ ...on, planId: "train", step: "moon", reached: true })).toBe(
    false,
  );
  expect(isTap(on)).toBe(false);
  expect(isTap(null)).toBe(false);
});

it("keeps how far along the journey they are", () => {
  const { day } = home;
  const board = { day, planId: "train", step: "board" as const };
  const said = [{ leave_on: day, plan_id: "train", step: "airport" }];
  const [yes] = Object.entries(reachOf("trip", { ...board, reached: true }));
  const [no] = Object.entries(reachOf("trip", { ...board, reached: false }));
  expect(isTap(yes[1])).toBe(true);
  // Taken back is the same tap said again, not one more.
  expect(no[0]).toBe(yes[0]);
  const both = [...said, { leave_on: day, plan_id: "train", step: "board" }];
  expect(withReaches(said, [yes[1]])).toEqual(both);
  expect(withReaches(both, [yes[1]])).toEqual(both);
  expect(withReaches(both, [no[1]])).toEqual(said);
  // Another day's train is another train.
  expect(withReaches(both, [{ ...no[1], day: "2027-01-03" }])).toEqual(both);
});
