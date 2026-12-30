/**
 * The flat map of the world (Web Mercator, as every street map uses it), and
 * a camera above it. Our own pins and route are placed with these sums, so
 * they stand where they should with or without a map behind them.
 */
import type { Point } from "@/features/travel/distance";

/** A place on that map: 0 to 1 from west to east, and from north to south. */
export type Spot = { x: number; y: number };
/** What it looks at, and how close it is: one more is twice as large. */
export type Camera = Spot & { zoom: number };
export type Box = { width: number; height: number };
/** What lies over the edges of the map, such as the bars, in pixels. */
export type Edges = {
  top: number;
  right: number;
  bottom: number;
  left: number;
};

/** The whole world is this many pixels wide at zoom 0, as in MapLibre. */
const WORLD = 512;
export const FARTHEST = 1.5;
export const NEAREST = 18;
/** Close enough to read the streets around one place. */
const AROUND_ONE = 14.5;
/** Two doors apart is no reason to look at the doors. */
const CLOSEST_FIT = 16;

export const worldAt = (zoom: number) => WORLD * 2 ** zoom;

export function onWorld({ lat, lon }: Point): Spot {
  const angle = (lat * Math.PI) / 180;
  return {
    x: (lon + 180) / 360,
    y: (1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2,
  };
}

/** The other way round: what is at a spot. */
export function pointAt({ x, y }: Spot): Point {
  return {
    lat: (Math.atan(Math.sinh(Math.PI * (1 - 2 * y))) * 180) / Math.PI,
    lon: x * 360 - 180,
  };
}

/** Where a spot is on the screen, from its top left corner. */
export function toScreen(camera: Camera, box: Box, spot: Spot): Spot {
  const world = worldAt(camera.zoom);
  return {
    x: (spot.x - camera.x) * world + box.width / 2,
    y: (spot.y - camera.y) * world + box.height / 2,
  };
}

/** What is under a finger. */
export function underFinger(camera: Camera, box: Box, at: Spot): Spot {
  const world = worldAt(camera.zoom);
  return {
    x: camera.x + (at.x - box.width / 2) / world,
    y: camera.y + (at.y - box.height / 2) / world,
  };
}

const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));

/** The furthest away at which the world still fills the screen. */
const farthest = ({ width, height }: Box) =>
  Math.max(FARTHEST, Math.log2(Math.max(width, height) / WORLD));

/** Keeps the camera above the world, and within what it can zoom to. */
export function within({ x, y, zoom }: Camera, box: Box): Camera {
  const near = clamp(zoom, farthest(box), NEAREST);
  // Past the poles there is nothing to see.
  const half = box.height / 2 / worldAt(near);
  return {
    x: clamp(x, 0, 1),
    y: half >= 0.5 ? 0.5 : clamp(y, half, 1 - half),
    zoom: near,
  };
}

/** Zooms while what is at `at` stays where it is: under the fingers. */
export function zoomAround(
  camera: Camera,
  box: Box,
  at: Spot,
  zoom: number,
): Camera {
  const held = underFinger(camera, box, at);
  const next = { ...camera, zoom: clamp(zoom, farthest(box), NEAREST) };
  const moved = underFinger(next, box, at);
  return within(
    {
      zoom: next.zoom,
      x: next.x + held.x - moved.x,
      y: next.y + held.y - moved.y,
    },
    box,
  );
}

/** Whether a camera shows a spot clear of the edges. */
export function isInside(
  camera: Camera,
  box: Box,
  spot: Spot,
  { top, right, bottom, left }: Edges,
): boolean {
  const { x, y } = toScreen(camera, box, spot);
  return (
    x > left && x < box.width - right && y > top && y < box.height - bottom
  );
}

/** The camera that shows every spot, as near as it can, clear of the edges. */
export function fit(
  spots: Spot[],
  box: Box,
  edges: Edges,
  closest = CLOSEST_FIT,
): Camera | null {
  if (spots.length === 0) return null;
  const xs = spots.map(({ x }) => x);
  const ys = spots.map(({ y }) => y);
  const [west, east] = [Math.min(...xs), Math.max(...xs)];
  const [north, south] = [Math.min(...ys), Math.max(...ys)];
  const room = {
    width: Math.max(80, box.width - edges.left - edges.right),
    height: Math.max(80, box.height - edges.top - edges.bottom),
  };
  const isOne = east - west < 1e-7 && south - north < 1e-7;
  const zoom = isOne
    ? AROUND_ONE
    : clamp(
        Math.min(
          Math.log2(room.width / WORLD / Math.max(east - west, 1e-9)),
          Math.log2(room.height / WORLD / Math.max(south - north, 1e-9)),
        ),
        FARTHEST,
        closest,
      );
  // The middle of what is free is not the middle of the screen.
  const world = worldAt(zoom);
  return within(
    {
      zoom,
      x: (west + east) / 2 + (edges.right - edges.left) / 2 / world,
      y: (north + south) / 2 + (edges.bottom - edges.top) / 2 / world,
    },
    box,
  );
}

/** The camera moved just as far as it takes to have a spot clear of the edges. */
export function inSight(
  camera: Camera,
  spot: Spot,
  box: Box,
  edges: Edges,
): Camera {
  const { x, y } = toScreen(camera, box, spot);
  const world = worldAt(camera.zoom);
  const right = Math.max(edges.left, box.width - edges.right);
  const bottom = Math.max(edges.top, box.height - edges.bottom);
  return within(
    {
      zoom: camera.zoom,
      x: camera.x + (x - clamp(x, edges.left, right)) / world,
      y: camera.y + (y - clamp(y, edges.top, bottom)) / world,
    },
    box,
  );
}

/** Spots, and how far from the edges they should be. */
export type Framed = { spots: Spot[]; edges: Edges };

/**
 * The camera moved, and lifted by as little as it takes, until it shows all of
 * these too. Null where that takes more than `most` steps.
 */
export function widen(
  camera: Camera,
  box: Box,
  all: Framed[],
  most: number,
): Camera | null {
  const shown = all.filter(({ spots }) => spots.length > 0);
  for (let lifted = 0; lifted <= most; lifted += 0.05) {
    const zoom = camera.zoom - lifted;
    const world = worldAt(zoom);
    /** From where to where the middle can be, along one axis. */
    const reach = (
      along: "x" | "y",
      size: number,
      sides: (edges: Edges) => [before: number, after: number],
    ) => {
      const ends = shown.map(({ spots, edges }) => {
        const at = spots.map((spot) => spot[along]);
        const [before, after] = sides(edges);
        return {
          low: Math.max(...at) - (size / 2 - after) / world,
          high: Math.min(...at) + (size / 2 - before) / world,
        };
      });
      const low = Math.max(...ends.map((one) => one.low));
      const high = Math.min(...ends.map((one) => one.high));
      return low <= high ? clamp(camera[along], low, high) : null;
    };
    const x = reach("x", box.width, ({ left, right }) => [left, right]);
    const y = reach("y", box.height, ({ top, bottom }) => [top, bottom]);
    if (x !== null && y !== null) return within({ x, y, zoom }, box);
  }
  return null;
}

/**
 * Part of the way from one camera to another. Coming closer or going further
 * it keeps to one line, so what it flies to does not swing about. Between two
 * places at the same height it rises a little, to show how they lie.
 */
export function flight(from: Camera, to: Camera, box: Box, t: number): Camera {
  if (t >= 1) return to;
  const change = to.zoom - from.zoom;
  if (Math.abs(change) > 0.4) {
    const zoom = from.zoom + change * t;
    const [a, b, now] = [from.zoom, to.zoom, zoom].map((at) => 2 ** -at);
    const part = (now - a) / (b - a);
    return {
      zoom,
      x: from.x + (to.x - from.x) * part,
      y: from.y + (to.y - from.y) * part,
    };
  }
  const far =
    (Math.hypot(to.x - from.x, to.y - from.y) * worldAt(from.zoom)) /
    Math.max(1, Math.min(box.width, box.height));
  const rise = Math.max(0, Math.log2(Math.max(far, 1e-6)));
  return {
    zoom: Math.max(FARTHEST, from.zoom + change * t - rise * 4 * t * (1 - t)),
    x: from.x + (to.x - from.x) * t,
    y: from.y + (to.y - from.y) * t,
  };
}
