import type { Slot } from "../garments";

/** What stands on a shelf; everything else hangs. */
export const STANDS: ReadonlySet<Slot> = new Set([
  "shoes",
  "bag",
  "accessory",
  "beauty",
  "extra",
]);
const LONG: ReadonlySet<Slot> = new Set(["layer", "dress"]);

/** The parts of one closet: what goes on the two rods and on the shelf. */
export function arrange<T extends { slot: Slot }>(
  pieces: T[],
): [T[], T[], T[]] {
  const standing = pieces.filter((piece) => STANDS.has(piece.slot));
  const hanging = pieces.filter((piece) => !STANDS.has(piece.slot));
  if (hanging.length === 0 && standing.length > 5) {
    // Only shoes, say: they stand on all three shelves.
    const each = Math.ceil(standing.length / 3);
    return [
      standing.slice(0, each),
      standing.slice(each, 2 * each),
      standing.slice(2 * each),
    ];
  }
  const long = hanging.filter((piece) => LONG.has(piece.slot));
  const short = hanging.filter((piece) => !LONG.has(piece.slot));
  if (long.length > 0 && short.length > 0) return [long, short, standing];
  const half = Math.ceil(hanging.length / 2);
  return hanging.length > 4
    ? [hanging.slice(0, half), hanging.slice(half), standing]
    : [hanging, [], standing];
}
