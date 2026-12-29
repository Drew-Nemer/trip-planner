import type { PackingItem } from "@/lib/database.types";
import type { Leg } from "../leg";
import { type Inside, layOut } from "./lay";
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
/** More than this would be too small to tap on a phone. */
export const MOST_PILES = 12;

/** What is in the bag. The last thing in comes last, so it stays in sight. */
export function packedOf(items: PackingItem[], bagId: string, leg: Leg) {
  // Ticked a moment ago and not saved yet is newer than anything saved.
  const at = (item: PackingItem) =>
    (leg === "home" ? item.home_at : item.packed_at) ?? "9";
  return items
    .filter((item) => item.bag_id === bagId && item.packed)
    .sort(
      (a, b) =>
        at(a).localeCompare(at(b)) || a.created_at.localeCompare(b.created_at),
    );
}

const sizesOf = (items: PackingItem[]) =>
  items.map((item) => {
    const { w, h, isSmall } = artFor(item);
    return { id: item.id, w, h, isSmall };
  });

/** Where each of them lies. */
export function lieIn(inside: Inside, packed: PackingItem[]) {
  return layOut(sizesOf(packed), inside);
}

/** Where each pile lies, and the things in sight on it, from its corner. */
export function pileIn(floor: Floor, piles: Pile[]) {
  return layPiles(piles.length, 0, floor).piles.map((cell: Cell, at) => ({
    cell,
    things: fan(sizesOf(piles[at].items), { ...cell, x: 0, y: 0 }, floor.scale),
  }));
}
