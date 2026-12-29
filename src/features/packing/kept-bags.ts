import { outbox } from "@/features/offline/outbox";
import type { Bag, PackingItem } from "@/lib/database.types";

/** Where a thing was put on this phone. */
export type Put = {
  tripId: string;
  itemId: string;
  /** Null is in no bag. */
  bagId: string | null;
  pocket: string | null;
  /**
   * The places it may be in for this to count. Anywhere else, someone moved it
   * since, and it stays where they put it.
   */
  from: (string | null)[];
};

const isPlace = (place: unknown): place is string | null =>
  place === null || typeof place === "string";

/** What the phone kept may be from another release. */
export function isPut(value: unknown): value is Put {
  const put = value as Partial<Put> | null;
  return (
    typeof put?.tripId === "string" &&
    typeof put.itemId === "string" &&
    isPlace(put.bagId) &&
    isPlace(put.pocket) &&
    Array.isArray(put.from) &&
    put.from.every(isPlace)
  );
}

/** The bags picked for things on this phone, sent on when there is signal. */
export const keptBags = outbox({ name: "bags", path: "bags", isValue: isPut });

/** One thing on its way from the bag it is in to another. */
export type Move = Pick<Put, "bagId" | "pocket"> & {
  id: string;
  /** The bag it is in now. */
  from: string | null;
};

/**
 * Puts things in bags that are coming already, or out of them. It shows at
 * once and is sent behind it, like a tick, so it works without signal.
 */
export function keepBags(spaceKey: string, tripId: string, moves: Move[]) {
  const box = keptBags.of(spaceKey);
  const puts = moves.map(({ id, from, bagId, pocket }): [string, Put] => {
    const last = box[id];
    // The app may not have heard of the last one yet, or of the one before.
    const known = last
      ? [...(last.saved ? [] : last.value.from), last.value.bagId]
      : [];
    const places = [...new Set([...known, from])];
    return [id, { tripId, itemId: id, bagId, pocket, from: places }];
  });
  keptBags.put(spaceKey, Object.fromEntries(puts));
}

/** Things where they were put on this phone, over where the page has them. */
export function withBags(
  items: PackingItem[],
  puts: Put[],
  bags: Pick<Bag, "id" | "name">[],
): PackingItem[] {
  if (puts.length === 0) return items;
  const byItem = new Map(puts.map((put) => [put.itemId, put]));
  return items.map((item) => {
    const put = byItem.get(item.id);
    if (!put) return item;
    const { bagId: bag_id, pocket } = put;
    if (bag_id === null) return { ...item, bag_id, bag: null, pocket: null };
    const bag = bags.find(({ id }) => id === bag_id)?.name;
    // It was deleted since, so the page knows better.
    return bag ? { ...item, bag_id, bag, pocket } : item;
  });
}
