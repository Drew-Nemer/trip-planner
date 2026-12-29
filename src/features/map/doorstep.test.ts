import { describe, expect, it } from "vitest";
import { openRoad } from "./doorstep";
import { type Route, whereAt } from "./journey";
import { measure } from "./line";
import { worldAt } from "./project";

const ZOOM = 14;
const MAN = 74;
const px = (pixels: number) => pixels / worldAt(ZOOM);

/** Two buildings, so many pixels apart, with a straight way between them. */
function twoAt(across: number, down: number) {
  const [a, b] = [
    { x: 0.5, y: 0.5 },
    { x: 0.5 + px(across), y: 0.5 + px(down) },
  ];
  const route = {
    halts: [],
    at: [a, b],
    stretches: [[{ ...measure([a, b]), mode: "walk" }]],
  } as unknown as Route;
  const road = openRoad(
    route,
    0,
    [
      { spot: a, wide: 50, tall: 60 },
      { spot: b, wide: 50, tall: 60 },
    ],
    MAN,
    ZOOM,
  );
  return { route, road };
}

describe("openRoad", () => {
  it("begins past the first building and ends before the next", () => {
    const { route, road } = twoAt(300, 0);
    if (!road) throw new Error("There is room between them.");
    const off = whereAt(route, road.from);
    // Half the building, and half of them.
    expect((off?.x ?? 0) - 0.5).toBeGreaterThanOrEqual(px(25 + MAN * 0.16));
    expect(road.from).toBeLessThan(0.2);
    expect(road.to).toBeGreaterThan(0.8);
  });

  it("goes further before they pass below its windows", () => {
    const south = twoAt(0, 300).road;
    const north = twoAt(0, -300).road;
    expect(south?.from).toBeGreaterThanOrEqual(MAN / 300);
    expect(north?.from).toBeLessThan(south?.from ?? 0);
  });

  it("knows none between two that stand side by side", () => {
    expect(twoAt(60, 0).road).toBeNull();
  });
});
