import { withSignal } from "@/components/save-failed";
import type { PackingItem } from "@/lib/database.types";
import { moveItems, restoreItems } from "./actions";
import type { BagOnTrip } from "./bags";
import { inNoBag } from "./group";
import { placeOf } from "./leg";
import { sureBagFor } from "./room/where";

/** Nobody asked for the bag, so nobody has to hear that it didn't work. */
const quietly = (save: () => Promise<unknown>) =>
  withSignal(save).then(
    () => true,
    () => false,
  );

/**
 * When each thing was packed last. Taken out and packed again in one go, the
 * older taking out comes last on a slow line, and must not undo the newer tap.
 */
const lastPacked = new Map<string, object>();

/**
 * For a thing that is ticked outside Packing: when it is in no bag and it is
 * clear which one is meant, it goes in there, as it does on Packing. Nothing
 * is asked. Gives back what takes it out again.
 */
export async function intoSureBag(
  spaceKey: string,
  tripId: string,
  { item, bags }: { item: PackingItem; bags: BagOnTrip[] },
): Promise<(() => Promise<unknown>) | null> {
  const mine = {};
  lastPacked.set(item.id, mine);
  const bag = inNoBag([item], bags).length > 0 && sureBagFor(item, bags);
  if (!bag) return null;
  const to = { bagId: bag.id, newBag: null, pocket: null };
  if (!(await quietly(() => moveItems(spaceKey, tripId, [item.id], to)))) {
    return null;
  }
  const before = [{ ...placeOf(item), packed: false }];
  return async () =>
    lastPacked.get(item.id) === mine &&
    quietly(() => restoreItems(spaceKey, before));
}
