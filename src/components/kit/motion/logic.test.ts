import { describe, expect, it } from "vitest";
import {
  boardSize,
  boardSpots,
  boxAt,
  dropBox,
  hopTime,
  landingIndex,
  leanToward,
  moveRow,
  placeOf,
  pullDecision,
  roadBetween,
  rollCells,
  stepPlace,
  swipeDone,
  swipeStart,
  trailDrawn,
} from "./logic";

describe("pulling a piece out of a row", () => {
  it("lifts at once when a finger pulls across a sideways row", () => {
    expect(pullDecision(2, -12, true, "x")).toBe("lift");
    expect(pullDecision(3, -6, true, "x")).toBe("wait");
  });

  it("lets a sideways flick scroll the row instead", () => {
    expect(pullDecision(14, -3, true, "x")).toBe("scroll");
    expect(pullDecision(-9, 2, true, "x")).toBe("scroll");
  });

  it("does the same the other way round for a list that scrolls up and down", () => {
    expect(pullDecision(13, 1, true, "y")).toBe("lift");
    expect(pullDecision(1, 15, true, "y")).toBe("scroll");
  });

  it("lifts in any direction where nothing scrolls", () => {
    expect(pullDecision(9, 9, true, "none")).toBe("lift");
    expect(pullDecision(4, 4, true, "none")).toBe("wait");
  });

  it("lifts a mouse drag after a few pixels, whichever way it goes", () => {
    expect(pullDecision(5, 0, false, "x")).toBe("lift");
    expect(pullDecision(2, 2, false, "x")).toBe("wait");
  });
});

describe("finding what a piece is over", () => {
  const boxes = [
    { id: "figure", box: { left: 0, top: 0, right: 100, bottom: 200 } },
    { id: "bag", box: { left: 150, top: 0, right: 200, bottom: 50 } },
  ];

  it("picks the box under the point", () => {
    expect(boxAt(boxes, 50, 50)?.id).toBe("figure");
    expect(boxAt(boxes, 160, 10)?.id).toBe("bag");
    expect(boxAt(boxes, 120, 10)).toBeNull();
  });

  it("reaches for the nearest box when asked to", () => {
    expect(dropBox(boxes, 140, 25)).toBeNull();
    expect(dropBox(boxes, 140, 25, 40)?.id).toBe("bag");
    expect(dropBox(boxes, 125, 300, 40)).toBeNull();
  });

  it("prefers the box under the point over a nearer middle", () => {
    expect(dropBox(boxes, 99, 10, 200)?.id).toBe("figure");
  });
});

describe("swiping a row", () => {
  const both = { right: true, left: true };

  it("waits until the finger has gone somewhere", () => {
    expect(swipeStart(6, 3, both)).toBe("wait");
  });

  it("starts only when the movement is clearly sideways", () => {
    expect(swipeStart(14, 4, both)).toBe("swipe");
    expect(swipeStart(12, 11, both)).toBe("scroll");
    expect(swipeStart(3, 14, both)).toBe("scroll");
  });

  it("ignores a side that does nothing", () => {
    expect(swipeStart(-14, 2, { right: true, left: false })).toBe("scroll");
    expect(swipeStart(14, 2, { right: true, left: false })).toBe("swipe");
  });

  it("finishes past a third of the row, or 96px on a wide one", () => {
    expect(swipeDone(110, 300, 900)).toBe(true);
    expect(swipeDone(60, 300, 900)).toBe(false);
    expect(swipeDone(-100, 900, 900)).toBe(true);
  });

  it("finishes on a quick flick, but not a twitch", () => {
    expect(swipeDone(60, 300, 80)).toBe(true);
    expect(swipeDone(20, 300, 20)).toBe(false);
  });
});

describe("moving a row", () => {
  const days = [
    { id: "sat", rows: [{ id: "lesson" }, { id: "lunch" }, { id: "dinner" }] },
    { id: "sun", rows: [{ id: "brunch" }] },
    { id: "mon", rows: [] },
  ];
  const ids = (lists: typeof days) =>
    lists.map((list) => list.rows.map((row) => row.id).join(","));

  it("finds the place the pointer is at among the other rows", () => {
    expect(landingIndex([20, 60, 100], 5)).toBe(0);
    expect(landingIndex([20, 60, 100], 61)).toBe(2);
    expect(landingIndex([20, 60, 100], 500)).toBe(3);
    expect(landingIndex([], 10)).toBe(0);
  });

  it("knows where a row is", () => {
    expect(placeOf(days, "lunch")).toEqual({ list: "sat", index: 1 });
    expect(placeOf(days, "nothing")).toBeNull();
  });

  it("moves a row within its day", () => {
    expect(ids(moveRow(days, "lesson", { list: "sat", index: 2 }))).toEqual([
      "lunch,dinner,lesson",
      "brunch",
      "",
    ]);
    expect(ids(moveRow(days, "dinner", { list: "sat", index: 0 }))).toEqual([
      "dinner,lesson,lunch",
      "brunch",
      "",
    ]);
  });

  it("moves a row to another day, an empty one included", () => {
    expect(ids(moveRow(days, "lunch", { list: "sun", index: 0 }))).toEqual([
      "lesson,dinner",
      "lunch,brunch",
      "",
    ]);
    expect(ids(moveRow(days, "lunch", { list: "mon", index: 0 }))).toEqual([
      "lesson,dinner",
      "brunch",
      "lunch",
    ]);
  });

  it("changes nothing for a row or a day it does not know", () => {
    expect(moveRow(days, "nothing", { list: "sun", index: 0 })).toBe(days);
    expect(moveRow(days, "lunch", { list: "tue", index: 0 })).toBe(days);
  });

  it("leaves the days it did not touch as they were", () => {
    const moved = moveRow(days, "lesson", { list: "sat", index: 1 });
    expect(moved[1]).toBe(days[1]);
  });

  it("steps a row down through its day and on into the next", () => {
    const sizes = [
      { id: "sat", size: 3 },
      { id: "sun", size: 1 },
    ];
    expect(stepPlace(sizes, { list: "sat", index: 1 }, 1)).toEqual({
      list: "sat",
      index: 2,
    });
    expect(stepPlace(sizes, { list: "sat", index: 2 }, 1)).toEqual({
      list: "sun",
      index: 0,
    });
    expect(stepPlace(sizes, { list: "sun", index: 0 }, 1)).toBeNull();
  });

  it("steps a row up, landing at the end of the day before", () => {
    const sizes = [
      { id: "sat", size: 3 },
      { id: "sun", size: 1 },
    ];
    expect(stepPlace(sizes, { list: "sun", index: 0 }, -1)).toEqual({
      list: "sat",
      index: 3,
    });
    expect(stepPlace(sizes, { list: "sat", index: 0 }, -1)).toBeNull();
  });
});

describe("a number that rolls", () => {
  it("rolls only the digits that changed", () => {
    expect(rollCells("19", "20")).toEqual([
      { key: "c2", char: "2", was: "1", isNew: false },
      { key: "c1", char: "0", was: "9", isNew: false },
    ]);
    expect(rollCells("20", "21").map((cell) => cell.was)).toEqual([null, "0"]);
  });

  it("brings in a new column when the number grows", () => {
    expect(rollCells("9", "10")).toEqual([
      { key: "c2", char: "1", was: null, isNew: true },
      { key: "c1", char: "0", was: "9", isNew: false },
    ]);
  });

  it("keeps the units in the same column when the number shrinks", () => {
    expect(rollCells("10", "9")).toEqual([
      { key: "c1", char: "9", was: "0", isNew: false },
    ]);
  });

  it("moves nothing when the number is the same", () => {
    expect(rollCells("21", "21").every((cell) => cell.was === null)).toBe(true);
  });
});

describe("how much of the trail is drawn", () => {
  it("draws down to a line seven tenths of the way down the screen", () => {
    // A 1000px trail whose top is at the line: nothing yet.
    expect(trailDrawn(560, 1000, 800, 2000)).toBe(0);
    expect(trailDrawn(60, 1000, 800, 2000)).toBeCloseTo(0.5);
    expect(trailDrawn(-440, 1000, 800, 2000)).toBe(1);
  });

  it("is fully drawn when the whole trail is above the line", () => {
    expect(trailDrawn(100, 300, 800, 0)).toBe(1);
  });

  it("finishes at the end of the page even if the trail ends low", () => {
    // The page cannot scroll further and the trail ends at the bottom edge.
    expect(trailDrawn(200, 600, 800, 0)).toBe(1);
    // 100px of scrolling left: the line has moved down to where the end will be.
    expect(trailDrawn(300, 600, 800, 100)).toBeCloseTo(500 / 600);
  });

  it("counts a trail with no height as drawn", () => {
    expect(trailDrawn(0, 0, 800, 0)).toBe(1);
  });
});

describe("a card that leans", () => {
  const box = { left: 100, top: 100, width: 200, height: 100 };

  it("is flat in the middle", () => {
    expect(leanToward(box, 200, 150, 8)).toEqual({ rx: 0, ry: 0 });
  });

  it("leans away under the corner the pointer is on", () => {
    expect(leanToward(box, 300, 100, 8)).toEqual({ rx: 8, ry: 8 });
    expect(leanToward(box, 100, 200, 8)).toEqual({ rx: -8, ry: -8 });
  });

  it("never leans further than asked, even from outside", () => {
    expect(leanToward(box, 900, -500, 8)).toEqual({ rx: 8, ry: 8 });
  });
});

describe("the board", () => {
  it("adds a row when the last one is full", () => {
    expect(boardSize(3, 3).rows).toBe(1);
    expect(boardSize(4, 3).rows).toBe(2);
    expect(boardSize(0, 3).rows).toBe(1);
  });

  it("winds back and forth, so every step is to a neighbour", () => {
    const columns = boardSpots(7, 3).map((spot) => Math.floor(spot.x / 33.4));
    expect(columns).toEqual([0, 1, 2, 2, 1, 0, 0]);
  });

  it("reads down the page, and stays on the board", () => {
    const spots = boardSpots(20, 3);
    expect(spots[3].y).toBeGreaterThan(spots[2].y);
    for (const { x, y } of spots) {
      expect(x).toBeGreaterThan(0);
      expect(x).toBeLessThan(100);
      expect(y).toBeGreaterThan(0);
      expect(y).toBeLessThan(100);
    }
  });

  it("swings the road out toward the edge where a row ends", () => {
    expect(roadBetween({ x: 80, y: 20 }, { x: 80, y: 60 })).toBe(
      "M80 20C93 20 93 60 80 60",
    );
    expect(roadBetween({ x: 20, y: 60 }, { x: 20, y: 90 })).toBe(
      "M20 60C7 60 7 90 20 90",
    );
  });

  it("walks a long way faster, so nobody waits for the marker", () => {
    expect(hopTime(1)).toBe(220);
    expect(hopTime(10) * 10).toBeLessThanOrEqual(1100);
    expect(hopTime(100)).toBe(90);
  });
});
