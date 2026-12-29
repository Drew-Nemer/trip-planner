import { describe, expect, it } from "vitest";
import {
  fit,
  flight,
  inSight,
  isInside,
  onWorld,
  pointAt,
  toScreen,
  underFinger,
  widen,
  within,
  zoomAround,
} from "./project";
import { GARDEN, HOTEL, MARKET } from "./sample";

const BOX = { width: 390, height: 844 };
const EDGES = { top: 160, right: 60, bottom: 210, left: 60 };
const SPOTS = [HOTEL, MARKET, GARDEN].map(onWorld);

describe("the flat map", () => {
  it("has Greenwich in the middle, and north above south", () => {
    expect(onWorld({ lat: 0, lon: 0 })).toEqual({ x: 0.5, y: 0.5 });
    expect(onWorld(GARDEN).y).toBeLessThan(onWorld(HOTEL).y);
  });

  it("leads back to the same place", () => {
    const { lat, lon } = pointAt(onWorld(MARKET));
    expect(lat).toBeCloseTo(MARKET.lat, 9);
    expect(lon).toBeCloseTo(MARKET.lon, 9);
  });

  it("finds what is under a finger", () => {
    const camera = { ...onWorld(HOTEL), zoom: 14 };
    const spot = underFinger(camera, BOX, { x: 100, y: 200 });
    const seen = toScreen(camera, BOX, spot);
    expect(seen.x).toBeCloseTo(100, 6);
    expect(seen.y).toBeCloseTo(200, 6);
  });
});

describe("fit", () => {
  it("shows every place clear of the edges, as near as it can", () => {
    const camera = fit(SPOTS, BOX, EDGES);
    if (!camera) throw new Error("no camera");
    const seen = SPOTS.map((spot) => toScreen(camera, BOX, spot));
    for (const { x, y } of seen) {
      expect(x).toBeGreaterThanOrEqual(EDGES.left - 0.01);
      expect(x).toBeLessThanOrEqual(BOX.width - EDGES.right + 0.01);
      expect(y).toBeGreaterThanOrEqual(EDGES.top - 0.01);
      expect(y).toBeLessThanOrEqual(BOX.height - EDGES.bottom + 0.01);
    }
    const xs = seen.map(({ x }) => x);
    const ys = seen.map(({ y }) => y);
    const fills = Math.max(
      (Math.max(...xs) - Math.min(...xs)) / 270,
      (Math.max(...ys) - Math.min(...ys)) / 474,
    );
    expect(fills).toBeCloseTo(1, 2);
  });

  it("shows the streets around a single place, and nothing without any", () => {
    expect(fit([SPOTS[0]], BOX, EDGES)?.zoom).toBe(14.5);
    expect(fit([], BOX, EDGES)).toBeNull();
  });
});

describe("isInside", () => {
  it("tells what lies under the bars or off the screen", () => {
    const camera = { x: 0.5, y: 0.5, zoom: 10 };
    const at = (x: number, y: number) =>
      isInside(camera, BOX, underFinger(camera, BOX, { x, y }), EDGES);
    expect(at(BOX.width / 2, BOX.height / 2)).toBe(true);
    expect(at(EDGES.left + 1, EDGES.top + 1)).toBe(true);
    expect(at(EDGES.left - 1, BOX.height / 2)).toBe(false);
    expect(at(BOX.width / 2, BOX.height - EDGES.bottom + 1)).toBe(false);
    expect(at(BOX.width + 50, BOX.height / 2)).toBe(false);
  });
});

describe("widen", () => {
  const camera = { x: 0.5, y: 0.5, zoom: 10 };
  const near = { top: 12, right: 12, bottom: 12, left: 12 };
  const at = (x: number, y: number) => underFinger(camera, BOX, { x, y });
  const pins = { spots: [at(100, 300), at(300, 500)], edges: EDGES };

  it("only moves where that is enough", () => {
    const road = { spots: [at(200, 400), at(380, 400)], edges: near };
    const next = widen(camera, BOX, [pins, road], 0.8);
    expect(next?.zoom).toBe(10);
    expect(toScreen(next ?? camera, BOX, at(380, 400)).x).toBeCloseTo(378, 6);
  });

  it("goes no further off than it takes, and not too far", () => {
    const road = { spots: [at(-60, 400), at(440, 400)], edges: near };
    const next = widen(camera, BOX, [pins, road], 0.8);
    expect(next?.zoom).toBeLessThan(10);
    expect(next?.zoom).toBeGreaterThan(9.4);
    for (const { spots, edges } of [pins, road]) {
      for (const spot of spots) {
        expect(isInside(next ?? camera, BOX, spot, edges)).toBe(true);
      }
    }
    expect(widen(camera, BOX, [pins, road], 0.2)).toBeNull();
  });

  it("asks nothing of a list without spots", () => {
    expect(widen(camera, BOX, [pins, { spots: [], edges: near }], 0.8)).toEqual(
      camera,
    );
  });
});

describe("moving the camera", () => {
  const camera = { ...onWorld(HOTEL), zoom: 13 };

  it("zooms around the fingers", () => {
    const at = { x: 300, y: 250 };
    const held = underFinger(camera, BOX, at);
    const seen = toScreen(zoomAround(camera, BOX, at, 15), BOX, held);
    expect(seen.x).toBeCloseTo(at.x, 4);
    expect(seen.y).toBeCloseTo(at.y, 4);
  });

  it("stays above the world, which always fills the screen", () => {
    const far = within({ x: 2, y: -1, zoom: -3 }, BOX);
    expect(far.zoom).toBe(1.5);
    expect(far.x).toBe(1);
    expect(toScreen(far, BOX, { x: 0, y: 0 }).y).toBeLessThanOrEqual(0.01);
    const wide = within(
      { x: 0.5, y: 0.5, zoom: 0 },
      { width: 3000, height: 9 },
    );
    expect(512 * 2 ** wide.zoom).toBeCloseTo(3000, 6);
  });

  it("moves no further than it takes to have somebody in sight", () => {
    const here = onWorld(HOTEL);
    expect(inSight(camera, here, BOX, EDGES).x).toBeCloseTo(camera.x, 12);
    const away = onWorld({ lat: HOTEL.lat, lon: HOTEL.lon + 0.2 });
    const seen = toScreen(inSight(camera, away, BOX, EDGES), BOX, away);
    expect(seen.x).toBeCloseTo(BOX.width - EDGES.right, 4);
  });

  it("flies from one place to the other, and ends exactly there", () => {
    const to = { ...onWorld(GARDEN), zoom: 15 };
    expect(flight(camera, to, BOX, 1)).toEqual(to);
    expect(flight(camera, to, BOX, 0).x).toBeCloseTo(camera.x, 12);
  });

  it("rises on a long flight at one height", () => {
    const to = { ...onWorld({ lat: 45.9, lon: -123.9 }), zoom: 13 };
    expect(flight(camera, to, BOX, 0.5).zoom).toBeLessThan(11);
  });
});
