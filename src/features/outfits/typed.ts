import { guessCategory } from "@/features/packing/categories";
import type { PackingCategory, PackingItem } from "@/lib/database.types";
import { type Slot, slotByName, slotTyped } from "./garments";

/**
 * How a new piece goes on the packing list: its group, and its part of the
 * look where its name doesn't say that. `under` is the part it was typed under.
 */
export function filedAs(
  name: string,
  under: Slot | null,
): Pick<PackingItem, "category" | "slot"> {
  const goes = under && slotTyped(name, under);
  return {
    category: categoryUnder(guessCategory(name), goes),
    slot: slotByName(name) ? null : goes,
  };
}

/**
 * The packing group for a piece typed under a part of the outfit. When its
 * name gives nothing away ("Docs"), the part does: shoes go with the shoes.
 */
function categoryUnder(
  guess: PackingCategory,
  under: Slot | null,
): PackingCategory {
  if (guess !== "other" || !under || under === "extra") return guess;
  if (under === "shoes" || under === "beauty") return under;
  if (under === "bag" || under === "accessory") return "accessories";
  return "clothing";
}

export const sameName = (one: string, other: string) =>
  one.toLowerCase() === other.toLowerCase();

/** What is called that on the list already: the wearer's own, or a shared one. */
export function packedAs<T extends Pick<PackingItem, "name" | "person_id">>(
  name: string,
  packed: readonly T[],
  wearerId: string | null,
): T | undefined {
  const called = packed.filter((item) => sameName(item.name, name));
  return (
    called.find((item) => item.person_id === wearerId) ??
    called.find((item) => item.person_id === null)
  );
}

/**
 * A new piece as she wears it while it is being saved. The page makes its id,
 * so it can be changed, packed and undone before the answer is there.
 */
export function newPiece(
  name: string,
  under: Slot,
  wearerId: string | null,
): PackingItem {
  return {
    ...filedAs(name, under),
    id: crypto.randomUUID(),
    name,
    person_id: wearerId,
    // Nothing on this screen reads these two. They come with the save.
    space_id: "",
    trip_id: "",
    bag_id: null,
    bag: null,
    pocket: null,
    details: {},
    size: null,
    look: null,
    quantity: 1,
    packed: false,
    packed_at: null,
    home: null,
    home_at: null,
    home_only: false,
    created_at: new Date().toISOString(),
  };
}
