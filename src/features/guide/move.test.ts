import { expect, it } from "vitest";
import { TOUR } from "./guides";
import { readMove } from "./move";

const kept = (more: object) =>
  JSON.stringify({ id: "tour", index: 2, at: 1000, ...more });

it("goes on with the step that was on its way to the page", () => {
  expect(readMove(kept({}), 5000)).toEqual({ guide: TOUR, index: 2 });
});

it("leaves an old step alone", () => {
  expect(readMove(kept({}), 60_000)).toBeNull();
});

it("starts nothing when what was kept is no step any more", () => {
  expect(readMove(kept({ id: "gone" }), 5000)).toBeNull();
  expect(readMove(kept({ index: 40 }), 5000)).toBeNull();
  expect(readMove("{oops", 5000)).toBeNull();
  expect(readMove("null", 5000)).toBeNull();
});
