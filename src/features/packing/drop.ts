/**
 * What letting go of a carried thing means. The places are a bag's id, or one
 * of the two words here; the tray at the foot of the screen and the bags in
 * the list are told apart, because putting a thing back down in the bag it
 * came from is not the same as choosing that bag.
 */
export const PACKED = "packed";
export const OUT = "out";

const TRAY = "tray:";
const LIST = "list:";
export const trayTarget = (place: string) => `${TRAY}${place}`;
export const listTarget = (place: string) => `${LIST}${place}`;

export type Drop =
  /** Goes into this bag, packed. */
  | { does: "bag"; bagId: string }
  /** Stays where it is and is ticked. */
  | { does: "tick" }
  /** Leaves its bag and is unticked. */
  | { does: "out" }
  | { does: "nothing" };

export function readDrop(
  item: { bag_id: string | null; packed: boolean },
  target: string,
): Drop {
  const inList = target.startsWith(LIST);
  const place = target.slice(inList ? LIST.length : TRAY.length);
  if (place === OUT) {
    return { does: item.bag_id || item.packed ? "out" : "nothing" };
  }
  if (place === PACKED || place === item.bag_id) {
    return { does: item.packed || inList ? "nothing" : "tick" };
  }
  return { does: "bag", bagId: place };
}
