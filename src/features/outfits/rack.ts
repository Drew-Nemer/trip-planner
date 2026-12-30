import type { Slot } from "./garments";

/** A band of the figure that can be tapped or swiped, top to bottom. */
export type Zone = {
  name: string;
  /** Where the band starts and how tall it is, in percent of the figure. */
  top: number;
  height: number;
  /** What can be worn there, outermost first. */
  slots: Slot[];
  /** The part to open when nothing is on there yet. */
  empty: Slot;
};

export const ZONES: Zone[] = [
  {
    name: "head",
    top: 0,
    height: 15,
    slots: ["accessory", "beauty"],
    empty: "accessory",
  },
  {
    name: "top half",
    top: 15,
    height: 32,
    slots: ["layer", "dress", "top"],
    empty: "top",
  },
  {
    name: "legs",
    top: 47,
    height: 39,
    slots: ["bottom", "under"],
    empty: "bottom",
  },
  { name: "feet", top: 86, height: 14, slots: ["shoes"], empty: "shoes" },
];

/**
 * Which part of the outfit a touch on a band means. Only parts the wearer
 * has something for are offered. A swipe stays on the part already open; a
 * tap on the open part moves on to the next one in the same place, so a coat
 * gives way to the top under it.
 */
export function slotAt(
  zone: Zone,
  open: Slot,
  worn: ReadonlySet<Slot>,
  stocked: ReadonlySet<Slot>,
  gesture: "tap" | "swipe",
): Slot {
  const parts = zone.slots.filter((slot) => stocked.has(slot));
  if (parts.length === 0) return zone.empty;
  const at = parts.indexOf(open);
  if (at === -1) {
    return (
      parts.find((slot) => worn.has(slot)) ??
      (parts.includes(zone.empty) ? zone.empty : parts[0])
    );
  }
  if (gesture === "swipe") return open;
  return parts[(at + 1) % parts.length];
}

/**
 * One flip of the rack: which piece comes off and which goes on. The rack
 * runs through every piece and then "nothing", so flipping far enough always
 * takes the piece off. Only one piece changes, so a second top worn under
 * the first stays where it is.
 */
export function flip<T extends { id: string }>(
  rack: readonly T[],
  wornIds: readonly string[],
  step: 1 | -1,
): { off: T | null; on: T | null } {
  if (rack.length === 0) return { off: null, on: null };
  const now = rack.findLastIndex((piece) => wornIds.includes(piece.id));
  const off = now === -1 ? null : rack[now];
  const stops = rack.length + 1;
  // "Nothing" is the stop after the last piece.
  let to = now === -1 ? rack.length : now;
  for (let tried = 0; tried < stops; tried++) {
    to = (to + step + stops) % stops;
    if (to === rack.length) return { off, on: null };
    // Skip what is already on, so a flip never lands on a piece twice.
    if (!wornIds.includes(rack[to].id)) return { off, on: rack[to] };
  }
  return { off, on: null };
}

/** A sideways flick this quick and this long turns the rack. */
const FLICK_MS = 260;
const FLICK_PX = 28;

/**
 * What letting go of a garment lifted off the figure means. A quick sideways
 * flick turns the rack one piece along. Pulled well away from its place, it
 * comes off. Anything shorter and it stays on.
 */
export function letGo(
  { dx, dy, ms }: { dx: number; dy: number; ms: number },
  figureWidth: number,
): "next" | "back" | "off" | "stay" {
  const across = Math.abs(dx);
  if (ms < FLICK_MS && across >= FLICK_PX && across > Math.abs(dy) * 1.5)
    return dx < 0 ? "next" : "back";
  return Math.hypot(dx, dy) > figureWidth * 0.4 ? "off" : "stay";
}
