/**
 * What letting go of a carried thing means. The places are a bag's id, or one
 * of the three words here.
 */
export const PACKED = "packed";
export const OUT = "out";
/** The shelf of things still to pack, beside an open bag. */
export const SHELF = "shelf";

/** The tray with what is in a bag: what is let go there goes in that bag. */
const TRAY = "tray:";
export const trayOf = (bagId: string) => TRAY + bagId;
export const placeAt = (target: string) =>
  target.startsWith(TRAY) ? target.slice(TRAY.length) : target;

/** The kinds of thing in the hand: one still to pack, and one from the bag. */
export const LEFT = "left";
export const IN_BAG = "in";
/** A small bag, with everything in it, on its way into a big one. */
export const SMALL_BAG = "small";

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
  /** The bag that the one it is meant for lies in. */
  around: string | null = null,
): Drop {
  if (place === OUT) {
    return { does: item.bag_id || item.packed ? "out" : "nothing" };
  }
  if (place === SHELF) return { does: item.packed ? "untick" : "nothing" };
  if (place === PACKED || place === item.bag_id) {
    return { does: item.packed ? "nothing" : "tick" };
  }
  // The toothbrush goes in the suitcase by way of the toiletry bag in it.
  if (place === around && !item.packed) return { does: "tick" };
  return { does: "bag", bagId: place };
}
