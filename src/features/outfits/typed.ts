import { guessCategory } from "@/features/packing/categories";
import { nameKey } from "@/features/packing/words";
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

/**
 * A name as it is looked for on a list. "A hoodie" is one of the "Hoodies".
 * Of "my teddy" and "the fluffy one" only "teddy" and "fluffy" are left by the
 * time a line is taken apart, and they are what she called her coats.
 */
export const listKey = (name: string) =>
  nameKey(name)
    .replace(/^(?:the|my|our|her|his|their) (?=\S)/, "")
    .replace(/(?<=\S) one$/, "");

export const sameName = (one: string, other: string) =>
  listKey(one) === listKey(other);

const isWritten = (one: string, other: string) =>
  one.toLowerCase() === other.toLowerCase();

/**
 * What is called that on the list already: the wearer's own, or a shared one.
 * With both "Hoodie" and "Hoodies" there, it is the one written the same.
 */
export function packedAs<T extends Pick<PackingItem, "name" | "person_id">>(
  name: string,
  packed: readonly T[],
  wearerId: string | null,
): T | undefined {
  const called = packed.filter((item) => sameName(item.name, name));
  const exactly = called.filter((item) => isWritten(item.name, name));
  const whose = (some: T[], id: string | null) =>
    some.find((item) => item.person_id === id);
  return (
    whose(exactly, wearerId) ??
    whose(called, wearerId) ??
    whose(exactly, null) ??
    whose(called, null)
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
