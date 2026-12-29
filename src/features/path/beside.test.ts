import { describe, expect, it } from "vitest";
import { besideOf, makeRoom } from "./beside";

const one = { count: 1, wide: 30, edge: 160 };
const cafe = { row: 0, from: -30, to: 30 };

describe("besideOf", () => {
  it("stands on the side with the most room, clear of the picture", () => {
    const sign = { row: 0, from: -110, to: -50 };
    expect(besideOf(cafe, [sign, cafe], one)).toEqual([45]);
  });

  it("puts two people on either side", () => {
    expect(besideOf(cafe, [cafe], { ...one, count: 2 })).toEqual([-45, 45]);
  });

  it("puts both on one side where the other has no room", () => {
    const sign = { row: 0, from: -110, to: -35 };
    expect(besideOf(cafe, [sign, cafe], { ...one, count: 2 })).toEqual([
      45, 75,
    ]);
  });

  it("takes the middle of a gap that is too narrow", () => {
    const row = [
      { row: 0, from: -110, to: -50 },
      cafe,
      { row: 0, from: 44, to: 90 },
    ];
    expect(besideOf(cafe, row, one)).toEqual([-40]);
  });

  it("does not mind what stands on other rows", () => {
    const behind = { row: 1, from: 32, to: 90 };
    expect(besideOf(cafe, [cafe, behind], one)[0]).toBe(-45);
  });
});

describe("makeRoom", () => {
  it("lets two in the same gap stand side by side", () => {
    const [first, second] = makeRoom(
      [
        { x: 10, y: 0 },
        { x: 4, y: 0 },
      ],
      30,
    );
    expect([first.x, second.x]).toEqual([22, -8]);
  });

  it("leaves people alone who are far apart, or in another row", () => {
    const apart = [
      { x: 0, y: 0 },
      { x: 5, y: 150 },
      { x: 60, y: 0 },
    ];
    expect(makeRoom(apart, 30)).toEqual(apart);
  });
});
