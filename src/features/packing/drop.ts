/**
 * What letting go of a carried thing means. The places are a bag's id, or one
 * of the three words here.
 */
export const PACKED = "packed";
export const OUT = "out";
/** The shelf of things still to pack, beside an open bag. */
export const SHELF = "shelf";

export type Drop =
  /** Goes into this bag, packed. */
  | { does: "bag"; bagId: string }
  /** Stays where it is and is ticked. */
  | { does: "tick" }
  /** Is unticked, and still meant for the bag it is in. */
  | { does: "untick" }
  /** Leaves its bag and is unticked. */
  | { does: "out" }
  | { does: "nothing" };

export function readDrop(
  item: { bag_id: string | null; packed: boolean },
  place: string,
): Drop {
  if (place === OUT) {
    return { does: item.bag_id || item.packed ? "out" : "nothing" };
  }
  if (place === SHELF) return { does: item.packed ? "untick" : "nothing" };
  if (place === PACKED || place === item.bag_id) {
    return { does: item.packed ? "nothing" : "tick" };
  }
  return { does: "bag", bagId: place };
}
