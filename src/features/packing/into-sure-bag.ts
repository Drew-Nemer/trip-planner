import type { PackingItem } from "@/lib/database.types";
import type { BagOnTrip } from "./bags";
import { inNoBag } from "./group";
import { keepBags } from "./kept-bags";
import { sureBagFor } from "./room/where";

/**
 * When each thing was packed last. Taken out and packed again in one go, the
 * older taking out can come last, and must not undo the newer tap.
 */
const lastPacked = new Map<string, object>();

/**
 * For a thing that is ticked outside Packing: when it is in no bag and it is
 * clear which one is meant, it goes in there, as it does on Packing. Nothing
 * is asked, and it waits for signal like the tick. Gives back what takes it
 * out again.
 */
export function intoSureBag(
  spaceKey: string,
  tripId: string,
  { item, bags }: { item: PackingItem; bags: BagOnTrip[] },
): (() => Promise<void>) | null {
  const mine = {};
  lastPacked.set(item.id, mine);
  const bag = inNoBag([item], bags).length > 0 && sureBagFor(item, bags);
  if (!bag) return null;
  const { id, bag_id: before, pocket } = item;
  keepBags(spaceKey, tripId, [
    { id, from: before, bagId: bag.id, pocket: null },
  ]);
  return async () => {
    if (lastPacked.get(id) !== mine) return;
    keepBags(spaceKey, tripId, [{ id, from: bag.id, bagId: before, pocket }]);
  };
}
