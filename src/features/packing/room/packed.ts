import type { PackingItem } from "@/lib/database.types";
import type { Leg } from "../leg";
import { nameKey } from "../words";
import { hangUp, type Inside, layOut, type Spot } from "./lay";
import { type Cell, type Floor, fan, layPiles, type Pile } from "./piles";
import { artFor } from "./thing-art";

/** The inside of the open half in each drawing, in its own pixels. */
export const TALL: Floor = {
  width: 302,
  height: 240,
  scale: 1.15,
  piles: 4,
  organizers: 3,
};
export const WIDE: Floor = {
  width: 620,
  height: 276,
  scale: 1.6,
  piles: 7,
  organizers: 8,
};
/** The two drawings of the open case. A small bag looks the same in both. */
export type Floors = { tall: Floor; wide: Floor };
export const CASE: Floors = { tall: TALL, wide: WIDE };

/**
 * More would be too small to tap on a phone. One row of small bags in front
 * leaves room for three rows of piles, and two rows of them for two.
 */
export const mostPiles = (organizers: number) =>
  organizers > TALL.organizers ? 8 : 12;

/** What is in there. The last thing in comes last, so it stays in sight. */
export function packedOf(items: PackingItem[], leg: Leg) {
  // Ticked a moment ago and not saved yet is newer than anything saved.
  const at = (item: PackingItem) =>
    (leg === "home" ? item.home_at : item.packed_at) ?? "9";
  return items
    .filter((item) => item.packed)
    .sort(
      (a, b) =>
        at(a).localeCompare(at(b)) || a.created_at.localeCompare(b.created_at),
    );
}

const sizesOf = (items: PackingItem[]) => {
  const alike = lookAlikes(items);
  return items.map((item) => {
    const { w, h, isSmall } = artFor(item);
    const label = alike.has(item.id) ? labelWidth(item.name) : undefined;
    return { id: item.id, w, h, isSmall, label };
  });
};

/**
 * Small things that are drawn the same but are not the same, such as two
 * medicines. Only their names tell which is which, so those stay in sight.
 */
export function lookAlikes(items: PackingItem[]): Set<string> {
  const drawn = Map.groupBy(items, (item) => artFor(item).alike);
  return new Set(
    [...drawn].flatMap(([picture, some]) =>
      picture && new Set(some.map(({ name }) => nameKey(name))).size > 1
        ? some.map(({ id }) => id)
        : [],
    ),
  );
}

/** About how wide a name is on its label, on one line or two. */
function labelWidth(name: string): number {
  const longest = Math.max(...name.split(/[\s-]+/).map((word) => word.length));
  const line =
    name.length > 12 ? Math.max(longest, name.length / 2) : name.length;
  return Math.min(line, 13) * 6 + 12;
}

const shifted = (spots: Spot[], { x = 0, y = 0 }: Inside) =>
  spots.map((spot) => ({ ...spot, x: spot.x + x, y: spot.y + y }));

/** Where each of them lies. */
export function lieIn(inside: Inside, packed: PackingItem[]) {
  const { spots, hidden } = layOut(sizesOf(packed), inside);
  return { spots: shifted(spots, inside), hidden };
}

/** Where each of them hangs. */
export function hangIn(inside: Inside, packed: PackingItem[]) {
  const { spots, hidden } = hangUp(sizesOf(packed), inside);
  return { spots: shifted(spots, inside), hidden };
}

/** Where each pile lies, and the things in sight on it, from its corner. */
export function pileIn(floor: Floor, piles: Pile[], organizers = 0) {
  const cells = layPiles(piles.length, organizers, floor);
  return {
    piles: cells.piles.map((cell: Cell, at) => ({
      cell,
      things: fan(
        sizesOf(piles[at].items),
        { ...cell, x: 0, y: 0 },
        floor.scale,
      ),
    })),
    organizers: cells.organizers,
  };
}

/**
 * The same for things that lie side by side: what the small bags in front of
 * them leave free, and a place for each of those.
 */
export function besideBags(floor: Floor, things: number, organizers: number) {
  if (organizers === 0) return { floor, organizers: [] };
  const rows = things > floor.piles * 2 ? 2 : 1;
  const cells = layPiles(rows * floor.piles, organizers, floor);
  const { y, h } = cells.piles[cells.piles.length - 1];
  return {
    floor: { ...floor, height: y + h },
    organizers: cells.organizers,
  };
}
