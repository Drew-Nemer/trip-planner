import { describe, expect, it } from "vitest";
import {
  fitIn,
  flightPath,
  flungAway,
  hangsStill,
  landOn,
  MOST_LEAN,
  middleOf,
  mostlyUnder,
  STILL,
  type Swing,
  swingOn,
  TILE_FAR,
  tileDone,
  tugged,
} from "./flight-logic";

const box = (left: number, top: number, width: number, height: number) => ({
  left,
  top,
  right: left + width,
  bottom: top + height,
});

describe("fitIn", () => {
  it("fits a tall drawing by its height and a wide one by its width", () => {
    expect(fitIn(box(0, 0, 56, 56), 0.5)).toEqual({ width: 28, height: 56 });
    expect(fitIn(box(0, 0, 56, 56), 2)).toEqual({ width: 56, height: 28 });
  });

  it("fills the box when the drawing's shape is not known", () => {
    expect(fitIn(box(0, 0, 56, 40), Number.NaN)).toEqual({
      width: 56,
      height: 40,
    });
  });
});

describe("landOn", () => {
  /** Where a point of the copy ends up on the screen. */
  const placed = (
    point: { x: number; y: number },
    held: { x: number; y: number },
    { x, y, scale }: { x: number; y: number; scale: number },
  ) => ({
    x: held.x + (point.x - held.x) * scale + x,
    y: held.y + (point.y - held.y) * scale + y,
  });

  it("puts the middle of the drawing on the middle of the spot", () => {
    const drawing = box(4, 10, 56, 56);
    const spot = box(120, 90, 130, 260);
    for (const held of [
      { x: 0, y: 0 },
      { x: 30, y: 50 },
    ]) {
      const move = landOn(spot, drawing, held, 0.5);
      const at = placed(middleOf(drawing), held, move);
      expect(at.x).toBeCloseTo(185);
      expect(at.y).toBeCloseTo(220);
    }
  });

  it("grows the drawing to the size it has on the spot", () => {
    // 28 by 56 inside its square, 130 by 260 on her.
    const move = landOn(
      box(0, 0, 130, 260),
      box(0, 0, 56, 56),
      { x: 0, y: 0 },
      0.5,
    );
    expect(move.scale).toBeCloseTo(130 / 28);
  });

  it("keeps its size when there is nothing to measure", () => {
    const move = landOn(box(0, 0, 10, 10), box(0, 0, 0, 0), { x: 0, y: 0 }, 1);
    expect(move.scale).toBe(1);
  });
});

describe("swingOn", () => {
  const swing = (from: Swing, across: number, ms: number, frame = 16) => {
    let now = from;
    const angles: number[] = [];
    for (let at = 0; at < ms; at += frame) {
      now = swingOn(now, across, frame);
      angles.push(now.angle);
    }
    return { now, angles };
  };

  it("trails behind the hand, never past its limit by much", () => {
    const { angles } = swing(STILL, 3, 600);
    expect(angles.at(-1)).toBeGreaterThan(MOST_LEAN * 0.8);
    expect(Math.max(...angles)).toBeLessThan(MOST_LEAN * 1.4);
    expect(swing(STILL, -3, 600).angles.at(-1)).toBeLessThan(0);
  });

  it("swings past the middle when the hand stops, then hangs still", () => {
    const moving = swing(STILL, 2, 500).now;
    const { now, angles } = swing(moving, 0, 1200);
    expect(Math.min(...angles)).toBeLessThan(-1);
    expect(hangsStill(now)).toBe(true);
  });

  it("swings the same on a slow phone as on a fast one", () => {
    const fast = swing(STILL, 1, 320, 8).now;
    const slow = swing(STILL, 1, 320, 32).now;
    expect(slow.angle).toBeCloseTo(fast.angle, 5);
  });

  it("does not jump after the screen was away", () => {
    const { angle } = swingOn({ angle: 10, speed: 0 }, 0, 60_000);
    expect(Math.abs(angle)).toBeLessThan(15);
  });
});

describe("flungAway", () => {
  const at = { x: 100, y: 100 };
  const spot = { x: 200, y: 100 };

  it("is true for a quick throw the other way only", () => {
    expect(flungAway(at, spot, { x: -1, y: 0 })).toBe(true);
    expect(flungAway(at, spot, { x: 1, y: 0 })).toBe(false);
    expect(flungAway(at, spot, { x: -0.2, y: 0 })).toBe(false);
  });
});

describe("tugged", () => {
  it("gives less the harder it is pulled, and never more than its limit", () => {
    const near = tugged(20, 0).x;
    const far = tugged(400, 0).x;
    expect(near).toBeGreaterThan(2);
    expect(far).toBeGreaterThan(near);
    expect(far).toBeLessThan(14);
    expect(tugged(0, 0)).toEqual({ x: 0, y: 0 });
  });

  it("goes the way it is pulled", () => {
    const { x, y } = tugged(-30, 40);
    expect(x / y).toBeCloseTo(-30 / 40);
  });
});

describe("flightPath", () => {
  const path = flightPath({ x: 0, y: 0 }, { x: 200, y: 300 }, 4);

  it("starts where the piece was and ends exactly in place", () => {
    expect(path[0]).toMatchObject({ offset: 0, x: -200, y: -300, scale: 4 });
    const last = path.at(-1);
    expect(last?.offset).toBe(1);
    expect(last?.x).toBeCloseTo(0);
    expect(last?.y).toBeCloseTo(0);
    expect(last?.scale).toBeCloseTo(1);
    expect(last?.turn).toBeCloseTo(0);
  });

  it("rises on the way, and turns no more than a little", () => {
    const flat = flightPath({ x: 0, y: 0 }, { x: 200, y: 0 }, 1);
    expect(Math.min(...flat.map(({ y }) => y))).toBeLessThan(-20);
    expect(Math.max(...flat.map(({ turn }) => Math.abs(turn)))).toBeLessThan(
      7.1,
    );
  });

  it("can shrink on its way into something", () => {
    const into = flightPath({ x: 0, y: 0 }, { x: 9, y: 9 }, 1, {
      toScale: 0.3,
    });
    expect(into.at(-1)?.scale).toBeCloseTo(0.3);
  });
});

describe("mostlyUnder", () => {
  const shirt = box(80, 90, 80, 100);

  it("is true under a coat and false beside a scarf", () => {
    expect(mostlyUnder(shirt, [box(60, 80, 120, 260)])).toBe(true);
    expect(mostlyUnder(shirt, [box(100, 80, 40, 40)])).toBe(false);
    expect(mostlyUnder(shirt, [])).toBe(false);
  });
});

describe("tileDone", () => {
  it("needs a real slide, or a short quick flick", () => {
    expect(tileDone(TILE_FAR, 900)).toBe(true);
    expect(tileDone(-TILE_FAR, 900)).toBe(true);
    expect(tileDone(18, 40)).toBe(true);
    expect(tileDone(18, 400)).toBe(false);
    expect(tileDone(8, 5)).toBe(false);
  });
});
