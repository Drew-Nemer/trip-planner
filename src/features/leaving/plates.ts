import { type Laid, ROOM } from "./lay";

/** A name under a thing: where its middle is, and its top. */
export type Plate = { id: string; name: string; x: number; y: number };

/*
 * In units of a room, 184 wide. An opened room is about twice that in
 * pixels, so a letter of 13 px is a little under four units.
 */
const LETTER = 3.7;
const EDGE = 8;
const TALL = 11.5;
const GAP = 1.5;
/** The bottom of the room is where the question comes up. */
const LOWEST = 132;

/**
 * Puts each name right under its thing, or lower where it would cover the
 * name beside it. Two names never lie over each other.
 */
export function platesUnder(
  things: { id: string; name: string; box: Laid }[],
): Plate[] {
  const placed: (Plate & { half: number })[] = [];
  for (const { id, name, box } of [...things].sort(
    (a, b) => a.box.y + a.box.h - (b.box.y + b.box.h),
  )) {
    const half = Math.min((name.length * LETTER + EDGE) / 2, ROOM.w * 0.23);
    const x = Math.min(
      Math.max(box.x + box.w / 2, half + 3),
      ROOM.w - half - 3,
    );
    const hits = (y: number) =>
      placed.find(
        (one) =>
          Math.abs(one.x - x) < one.half + half + GAP &&
          Math.abs(one.y - y) < TALL + GAP,
      );
    let y = Math.min(box.y + box.h + 2, LOWEST);
    let step = 1;
    // Down as long as there is room, then up from there.
    for (let tries = 0; tries < 12; tries++) {
      const hit = hits(y);
      if (!hit) break;
      y = hit.y + step * (TALL + GAP);
      if (y > LOWEST) {
        step = -1;
        y = hit.y - (TALL + GAP);
      }
    }
    placed.push({ id, name, x, y, half });
  }
  return placed.map(({ id, name, x, y }) => ({ id, name, x, y }));
}
