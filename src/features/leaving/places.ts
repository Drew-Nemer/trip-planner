import { detailsOf } from "@/features/packing/details";
import { fileItem } from "@/features/packing/words";
import type { PackingItem } from "@/lib/database.types";

/**
 * Where to look before the door closes. Hotel staff name the same few spots
 * for what guests leave behind, and a room is walked through, not read from a
 * list of sixty things. In the order of a walk: what is plugged in, the
 * bathroom, the bed, then what is put away.
 */
export const PLACES = {
  plug: { label: "In the wall", look: "Behind the bed and the desk too" },
  bathroom: { label: "Bathroom", look: "Shower, counter, behind the door" },
  bed: { label: "Bed", look: "Under it, in the covers, the nightstand" },
  closet: { label: "Closet", look: "Hangers, drawers, by the door" },
  safe: { label: "Safe and desk", look: "Passport, wallet, jewelry" },
  fridge: { label: "Fridge", look: "Leftovers, drinks, medicine" },
} as const;

export type Place = keyof typeof PLACES;
export const PLACE_KEYS = Object.keys(PLACES) as [Place, ...Place[]];

type Thing = Pick<PackingItem, "name" | "category">;

const COLD = /\binsulin\b|\bice packs?\b|\bbreast milk\b/i;
const FOOD =
  /\b(food|snacks?|leftovers?|fruit|cheese|yogurts?|milk|juice|wine|beer|champagne|drinks?|chocolates?|cake|syrup)\b/i;
const BEDSIDE =
  /\b(ear ?plugs?|books?|pillows?|(sleep|eye) masks?|blankets?|teddy|stuffed|white noise|journal)\b/i;
const HUNG_IN_THE_BATHROOM = /\b(robe|towels?|loofah|shower cap)\b/i;
const FOR_THE_SUN =
  /\bsun(glasses|screen)?\b|\bafter[- ]sun\b|\baloe\b|\bspf\b/i;

/** Where in a room a thing most likely is, going by what it is. */
export function placeOf({ name, category }: Thing): Place {
  if (COLD.test(name)) return "fridge";
  if (HUNG_IN_THE_BATHROOM.test(name)) return "bathroom";
  const { kind } = fileItem(name);
  switch (category) {
    case "electronics":
      return "plug";
    case "toiletries":
    case "beauty":
    case "health":
      return "bathroom";
    case "documents":
      return "safe";
    case "clothing":
      // Swimsuits are left where they were hung to dry.
      return kind === "sleepwear"
        ? "bed"
        : kind === "swim"
          ? "bathroom"
          : "closet";
    case "accessories":
      if (kind === "jewelry") return "safe";
      return kind === "glasses" && !FOR_THE_SUN.test(name) ? "bed" : "closet";
    default:
      if (BEDSIDE.test(name)) return "bed";
      return FOOD.test(name) ? "fridge" : "closet";
  }
}

/** Kinds of thing that are used that same night or morning. */
const USED_THAT_MORNING = new Set([
  "teeth",
  "skin",
  "makeup",
  "hair-tools",
  "medication",
  "contacts",
  "chargers",
  "glasses",
  "sleepwear",
  "money",
  "keys",
]);
const ALSO_LAST =
  /^(cell ?|mobile ?)?phone$|\bdeodorant\b|\bpillow\b|\b(sleep|eye) mask\b/i;

/**
 * Whether a thing stays out until the morning of leaving: someone said so, or
 * it is what a person uses getting up. Everything else can go in the bag the
 * evening before.
 */
export function goesLast(item: Thing & Pick<PackingItem, "details">): boolean {
  if (detailsOf(item).last) return true;
  if (FOR_THE_SUN.test(item.name)) return false;
  const { kind } = fileItem(item.name);
  return (
    (kind !== null && USED_THAT_MORNING.has(kind)) || ALSO_LAST.test(item.name)
  );
}
