/**
 * "Flat iron, lipstick and moisturizer" names what to bring, though nobody
 * said "pack". Typed where a plan could be, it would become one plan by that
 * long name.
 */
import { parseQuickAdd } from "@/features/packing/quick-add";
import { fileItem, isDescribedName } from "@/features/packing/words";

/** Alone, these are something to do or a paper to get, as much as to bring. */
const COULD_BE_A_PLAN = new Set(["gear", "documents"]);
const IS_DOING = /^(?:workouts?|nails?|makeup|hoops?)$/i;

const mayBeAPlan = (name: string) =>
  COULD_BE_A_PLAN.has(fileItem(name).category) || IS_DOING.test(name.trim());

/** What is worn may be for the plan told right before it. */
const WORN = new Set(["clothing", "shoes", "accessories"]);

export type Things = { isAllWorn: boolean };

/** Null unless every word of it names something that goes in a bag. */
export function onlyThings(text: string): Things | null {
  if (/\d\s*[ap]\.?m\b|\?/i.test(text)) return null;
  const things = parseQuickAdd(text);
  if (things.length === 0) return null;
  if (!things.every(({ name }) => isDescribedName(name))) return null;
  if (things.length === 1 && mayBeAPlan(things[0].name)) return null;
  return {
    isAllWorn: things.every(({ name }) => WORN.has(fileItem(name).category)),
  };
}
