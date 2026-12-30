import type { PackingItem } from "@/lib/database.types";
import { lookFor } from "./croquis/croquis";
import { plainName } from "./croquis/details";
import { slotFor } from "./garments";

// Their names sound like clothes: a "makeup bag" is not carried with a look,
// and "travel docs" are papers, not boots.
const FOR_THE_SUITCASE =
  /\b(toiletry|toiletries|make ?up|cosmetics?|wash|laundry|lingerie|jewel(le)?ry|shoe|garment|camera|dry|trash|storage|packing) (bags?|case|cases|pouch|cubes?|cleaner|trees?|polish)\b|\bcharg|insoles?|\btape\b|nipple|hand ?warmers?|lights?\b|\bdocs?\b(?!.*marten)|lint|steamer/i;

/** Of what is filed under beauty, only this is seen on her. */
const ON_HER =
  /\bwigs?\b(?! cap)|lipstick|lashes|\b(hair|claw) (bows?|clips?|ties?|pins?)|barrette|scrunchie|headbands?|bobby pins?|perfume/i;

const CLOTHES = new Set(["clothing", "shoes", "accessories"]);
const NEVER = new Set(["electronics", "documents", "health"]);

/**
 * Whether a packed thing belongs in the closet: something she can have on or
 * carry with a look. Chargers and toothbrushes are only packed.
 */
export function isWorn(
  item: Pick<PackingItem, "name" | "category"> &
    Partial<Pick<PackingItem, "slot" | "look">>,
): boolean {
  const name = plainName(item);
  if (FOR_THE_SUITCASE.test(name)) return false;
  if (item.category === "beauty") return ON_HER.test(name);
  const slot = slotFor(item);
  if (item.slot && slot !== "extra") return true;
  if (NEVER.has(item.category)) return /watch/i.test(name);
  return lookFor(name, slot) !== null || CLOTHES.has(item.category);
}
