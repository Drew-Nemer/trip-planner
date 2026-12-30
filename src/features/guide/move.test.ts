import { expect, it } from "vitest";
import { TOUR } from "./guides";
import { readMove } from "./move";

const kept = (more: object) =>
  JSON.stringify({ id: "tour", index: 2, to: "/packing", at: 1000, ...more });

it("goes on with the step that was on its way to the page", () => {
  expect(readMove(kept({}), "/packing", 5000)).toEqual({
    guide: TOUR,
    index: 2,
  });
});

it("leaves an old step alone", () => {
  expect(readMove(kept({}), "/packing", 60_000)).toBeNull();
});

it("stays away from a page it was not going to, say after Back", () => {
  expect(readMove(kept({}), "/outfits", 5000)).toBeNull();
});

it("starts nothing when what was kept is no step any more", () => {
  expect(readMove(kept({ id: "gone" }), "/packing", 5000)).toBeNull();
  expect(readMove(kept({ index: 40 }), "/packing", 5000)).toBeNull();
  expect(readMove("{oops", "/packing", 5000)).toBeNull();
  expect(readMove("null", "/packing", 5000)).toBeNull();
});
