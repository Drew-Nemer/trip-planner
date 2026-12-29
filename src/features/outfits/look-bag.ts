import type { BagKind } from "@/features/packing/bags";
import type { Bag, PackingItem } from "@/lib/database.types";

type InABag = Pick<PackingItem, "bag_id">;

/** Where a piece is: which bag it is meant for, and whether it is in. */
export type InBag = Pick<
  PackingItem,
  "id" | "bag_id" | "bag" | "pocket" | "packed"
>;

export const whereIs = ({ id, bag_id, bag, pocket, packed }: InBag): InBag => ({
  id,
  bag_id,
  bag,
  pocket,
  packed,
});

/** Bags that clothes go into, the likeliest first. */
const FOR_CLOTHES: BagKind[] = ["suitcase", "carry_on", "duffel", "backpack"];

/**
 * The bag a look goes into: the one most of it is in or meant for, or else
 * the wearer's own suitcase, or a shared one. None when the trip has no bag
 * for it yet; packing is then only a tick, as on the packing list.
 */
export function bagForLook(
  pieces: InABag[],
  bags: Bag[],
  wearerId: string | null,
): Bag | null {
  const holds = (bag: Bag) =>
    pieces.filter((piece) => piece.bag_id === bag.id).length;
  const fullest = bags.reduce<Bag | null>(
    (most, bag) => (holds(bag) > (most ? holds(most) : 0) ? bag : most),
    null,
  );
  if (fullest) return fullest;
  const open = (owner: string | null) =>
    bags
      .filter(
        (bag) =>
          bag.person_id === owner && FOR_CLOTHES.includes(bag.kind as BagKind),
      )
      .sort(
        (a, b) =>
          FOR_CLOTHES.indexOf(a.kind as BagKind) -
          FOR_CLOTHES.indexOf(b.kind as BagKind),
      )[0];
  return (wearerId && open(wearerId)) || open(null) || null;
}

/**
 * Where a piece goes when it is packed: into its own bag when it has one, and
 * otherwise, or when it is put `here` by hand, into the one that is open.
 */
export const goesInto = (
  piece: InABag,
  bag: Bag | null,
  here: boolean,
): string | null => (bag && (here || !piece.bag_id) ? bag.id : piece.bag_id);
