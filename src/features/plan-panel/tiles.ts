/** A square of the map is this many pixels wide and high. */
const TILE = 256;
/** Close enough to read the street, and no closer. */
const NEAREST = 15;

export type Tile = { src: string; left: number; top: number };
export type Point = { lat: number; lon: number };
type Spot = { left: number; top: number };

/** Where a point is on a map of the whole world at a zoom, in pixels. */
function onWorld({ lat, lon }: Point, zoom: number): Spot {
  const size = TILE * 2 ** zoom;
  const angle = (lat * Math.PI) / 180;
  return {
    left: ((lon + 180) / 360) * size,
    top: ((1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2) * size,
  };
}

const middle = (values: number[]) =>
  (Math.min(...values) + Math.max(...values)) / 2;
const spread = (values: number[]) => Math.max(...values) - Math.min(...values);

/**
 * A piece of map that shows every point given, as near as it can: the squares
 * of OpenStreetMap's map that fill the box, and where in it each point is.
 * Only the squares in view are asked for, which is what its tile policy
 * allows: https://operations.osmfoundation.org/policies/tiles/
 */
export function layMap(
  points: Point[],
  box: { width: number; height: number },
  /** Kept free around the points, for their pictures and the buttons. */
  margin: { x: number; top: number; bottom: number },
): { tiles: Tile[]; spots: Spot[] } {
  const room = {
    width: Math.max(box.width - 2 * margin.x, 1),
    height: Math.max(box.height - margin.top - margin.bottom, 1),
  };
  let zoom = NEAREST;
  let world = points.map((point) => onWorld(point, zoom));
  while (
    zoom > 1 &&
    (spread(world.map((spot) => spot.left)) > room.width ||
      spread(world.map((spot) => spot.top)) > room.height)
  ) {
    zoom--;
    world = points.map((point) => onWorld(point, zoom));
  }
  // The box's top left corner on the map of the world.
  const left = Math.round(
    middle(world.map((spot) => spot.left)) - box.width / 2,
  );
  const top = Math.round(
    middle(world.map((spot) => spot.top)) - margin.top - room.height / 2,
  );
  return {
    tiles: tilesFrom({ left, top }, zoom, box),
    spots: world.map((spot) => ({
      left: Math.round(spot.left - left),
      top: Math.round(spot.top - top),
    })),
  };
}

function tilesFrom(
  { left, top }: Spot,
  zoom: number,
  box: { width: number; height: number },
): Tile[] {
  const count = 2 ** zoom;
  const tiles: Tile[] = [];
  const lastRow = Math.floor((top + box.height - 1) / TILE);
  const lastColumn = Math.floor((left + box.width - 1) / TILE);
  for (let row = Math.floor(top / TILE); row <= lastRow; row++) {
    // There is nothing past the poles, but east meets west.
    if (row < 0 || row >= count) continue;
    for (let col = Math.floor(left / TILE); col <= lastColumn; col++) {
      const column = ((col % count) + count) % count;
      tiles.push({
        src: `https://tile.openstreetmap.org/${zoom}/${column}/${row}.png`,
        left: col * TILE - left,
        top: row * TILE - top,
      });
    }
  }
  return tiles;
}
