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
/** So many go on a rod or a shelf before they are hard to tell apart. */
const ROOMY = 7;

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
  // A full rod gives some of its tops to one with room to spare.
  const spare = Math.floor((short.length - long.length) / 2);
  if (long.length > 0 && short.length > ROOMY && spare > 0) {
    const tops = short.filter((piece) => piece.slot === "top").slice(-spare);
    return [
      [...long, ...tops],
      short.filter((piece) => !tops.includes(piece)),
      standing,
    ];
  }
  if (long.length > 0 && short.length > 0) return [long, short, standing];
  const half = Math.ceil(hanging.length / 2);
  return hanging.length > 4
    ? [hanging.slice(0, half), hanging.slice(half), standing]
    : [hanging, [], standing];
}

/**
 * A full shelf in two parts: hats, gloves and necklaces hang on a rail at the
 * back, and shoes and bags stand in front. One with room to spare stays one.
 */
export function shelve<T extends { slot: Slot }>(standing: T[]): T[][] {
  if (standing.length <= ROOMY) return [standing];
  const front = standing.filter(
    ({ slot }) => slot === "shoes" || slot === "bag",
  );
  const back = standing.filter((piece) => !front.includes(piece));
  return front.length > 0 && back.length > 0 ? [back, front] : [standing];
}
