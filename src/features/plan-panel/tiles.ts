/** A square of the map is this many pixels wide and high. */
const TILE = 256;

export type Tile = { src: string; left: number; top: number };

/**
 * The squares of OpenStreetMap's map that fill a box, with a place at a given
 * point of it. Only the ones in view are asked for, which is what its tile
 * policy allows: https://operations.osmfoundation.org/policies/tiles/
 */
export function tilesFor(
  place: { lat: number; lon: number },
  zoom: number,
  box: { width: number; height: number },
  /** Where in the box the place goes, in pixels from its top left corner. */
  at: { left: number; top: number },
): Tile[] {
  const count = 2 ** zoom;
  const angle = (place.lat * Math.PI) / 180;
  // The box's top left corner, in pixels of the whole map at this zoom.
  const left = Math.round(((place.lon + 180) / 360) * count * TILE - at.left);
  const top = Math.round(
    ((1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2) * count * TILE - at.top,
  );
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
