import { formatWeekday } from "@/lib/dates";
import type { Look } from "./croquis/croquis";
import { lookWith, plainName, summaryOf } from "./croquis/details";
import { SLOTS, type Slot } from "./garments";
import type { OutfitView } from "./queries";

/** The plain color word people would use for a drawing's color. */
export function plainColor(hex: string): string {
  const [r, g, b] = [1, 3, 5].map(
    (at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255,
  );
  const [high, low] = [Math.max(r, g, b), Math.min(r, g, b)];
  const light = (high + low) / 2;
  const spread = high - low;
  const strong = spread / (1 - Math.abs(2 * light - 1) || 1);
  if (light < 0.17) return "black";
  if (light > 0.93) return "white";
  if (strong < 0.13) return light > 0.86 ? "white" : "grey gray";
  const turn =
    high === r
      ? ((g - b) / spread + 6) % 6
      : high === g
        ? (b - r) / spread + 2
        : (r - g) / spread + 4;
  const hue = turn * 60;
  if (hue >= 12 && hue < 48) {
    if (light > 0.72) return "beige";
    if (light < 0.45 || strong < 0.5) return "brown";
    return hue < 38 ? "orange" : "yellow gold";
  }
  if (hue < 12 || hue >= 345) return light > 0.68 ? "pink" : "red";
  if (hue < 70) return light > 0.8 ? "beige" : "yellow";
  if (hue < 170) return "green";
  if (hue < 255) return "blue";
  if (hue < 300) return "purple";
  return "pink";
}

export type Findable = { name: string; slot: Slot; look?: unknown };

/** Every word a piece can be found by: its names, its part, how it is drawn. */
function wordsOf(piece: Findable): string[] {
  const look: Look | null = lookWith(piece.name, piece.slot, piece.look);
  return [
    piece.name,
    plainName(piece),
    SLOTS[piece.slot],
    look ? summaryOf(look) : "",
    look?.colorKnown ? plainColor(look.color) : "",
  ]
    .join(" ")
    .toLowerCase()
    .split(/[^\p{L}\p{N}']+/u)
    .filter(Boolean);
}

/**
 * Whether what was typed is about this piece. Each word has to begin one of
 * its words, so "bl kn" finds a black knit, "blue" finds her Levi's, and
 * "boot" and "boots" find the same.
 */
export function finds(piece: Findable, typed: string): boolean {
  const asked = typed.toLowerCase().match(/[\p{L}\p{N}']+/gu) ?? [];
  if (asked.length === 0) return true;
  const words = wordsOf(piece);
  return asked.every((word) => {
    const one = word.length > 3 ? word.replace(/s$/, "") : word;
    return words.some((each) => each.startsWith(one));
  });
}

/** The day a look is worn first, "Sat", or its name when it has no day. */
const shortWhen = (outfit: OutfitView): string => {
  const day = outfit.plans[0]?.day ?? outfit.day;
  return day ? formatWeekday(day).slice(0, 3) : outfit.name;
};

/**
 * When she wears each piece in another look, such as "Sat", first day first.
 * Pieces only worn in this look are left out.
 */
export function wornElsewhere(
  outfit: Pick<OutfitView, "id">,
  /** Her looks, in trip order. */
  looks: OutfitView[],
): Record<string, string[]> {
  const elsewhere: Record<string, string[]> = {};
  for (const look of looks) {
    if (look.id === outfit.id) continue;
    const when = shortWhen(look);
    for (const { id } of look.pieces) {
      const known = elsewhere[id] ?? [];
      if (!known.includes(when)) elsewhere[id] = [...known, when];
    }
  }
  return elsewhere;
}
