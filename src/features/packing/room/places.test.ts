import { describe, expect, it } from "vitest";
import { placesIn } from "./places";

const some = (count: number, name = "thing") =>
  Array.from({ length: count }, (_, at) => `${name} ${at + 1}`);

describe("placesIn", () => {
  it("lays what came behind what lay there", () => {
    expect(placesIn(["jeans"], ["socks", "belt"], false)).toEqual([
      "jeans",
      "socks",
      "belt",
    ]);
  });

  // The tray would grow and push down the next thing to tap.
  it.each([
    ["nothing", 0, 4],
    ["three things", 3, 4],
    ["a full row of things", 4, 4],
    ["five things", 5, 8],
    ["two full rows of things", 8, 8],
    ["more, which are swiped", 9, 16],
  ])("begins no new row while things come: %s", (_, lay, places) => {
    expect(placesIn(some(lay), some(9, "new"), false)).toHaveLength(places);
  });

  it("has one row for piles, and swipes them from the fifth", () => {
    expect(placesIn(some(3), some(2, "new"), true)).toHaveLength(5);
    expect(placesIn([], some(13, "new"), true)).toHaveLength(8);
  });
});
