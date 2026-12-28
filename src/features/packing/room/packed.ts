import type { PackingItem } from "@/lib/database.types";
import type { Leg } from "../leg";
import { type Inside, layOut } from "./lay";
import { artFor } from "./thing-art";

/** The inside of the open half in each drawing, in its own pixels. */
export const TALL: Inside = { width: 298, height: 170, scale: 1 };
export const WIDE: Inside = { width: 556, height: 226, scale: 1.55 };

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

/** Where each of them lies. */
export function lieIn(inside: Inside, packed: PackingItem[]) {
  return layOut(
    packed.map((item) => {
      const { w, h } = artFor(item);
      return { id: item.id, w, h };
    }),
    inside,
  );
}
