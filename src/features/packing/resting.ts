import type { PackingItem } from "@/lib/database.types";

/** Where a thing lies: packed or not, and in which bag. */
type Place = Pick<PackingItem, "packed" | "bag_id" | "bag" | "pocket">;
export type Resting = ReadonlyMap<string, Place>;

export const NONE: Resting = new Map();

/**
 * How long after the last touch the list puts itself in order. Longer than
 * the pause between two taps of somebody who reads on: a tap just after it
 * moved counts for nothing, so it should move when nobody is tapping.
 */
export const RESTS_MS = 5000;

/**
 * How long a shelf with nothing left to tap stays bare, though there is more
 * to pack: long enough to see the last thing go in.
 */
export const BARE_MS = 800;

/**
 * How long after that a tap may still be meant for what lay there before: the
 * finger was on its way when everything moved.
 */
export const MOVED_MS = 500;

/** These were just ticked. What rests already keeps the place it had first. */
export function withResting(now: Resting, some: PackingItem[]): Resting {
  const next = new Map(now);
  for (const { id, packed, bag_id, bag, pocket } of some) {
    if (!next.has(id)) next.set(id, { packed, bag_id, bag, pocket });
  }
  return next;
}

/** A thing as it lay before this run of taps, or as it is. */
export function asItLay(item: PackingItem, resting: Resting): PackingItem {
  const place = resting.get(item.id);
  return place ? { ...item, ...place } : item;
}

/** Where something to tap lay on the screen. */
export type Laid<Row> = {
  row: Row;
  at: Pick<DOMRect, "left" | "right" | "top" | "bottom">;
};

/** Whether this very row lay under the finger already before the others moved. */
export const wasThere = <Row>(
  laid: Laid<Row>[],
  tapped: Row,
  { x, y }: { x: number; y: number },
): boolean =>
  laid.some(
    ({ row, at }) =>
      row === tapped &&
      x >= at.left &&
      x <= at.right &&
      y >= at.top &&
      y <= at.bottom,
  );
