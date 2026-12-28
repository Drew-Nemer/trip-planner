import type { LucideIcon } from "lucide-react";
import { PACKING_ICONS } from "@/components/icons";
import type { PackingCategory } from "@/lib/database.types";
import { fileItem } from "./words";

/**
 * In the order they are listed on the packing page: what a trip cannot go
 * without first, then from the body outward in the order a person gets
 * dressed, then objects.
 */
export const PACKING_CATEGORIES: Record<
  PackingCategory,
  { label: string; icon: LucideIcon }
> = {
  documents: { label: "Documents & money", icon: PACKING_ICONS.documents },
  health: { label: "Health", icon: PACKING_ICONS.health },
  clothing: { label: "Clothing", icon: PACKING_ICONS.clothing },
  shoes: { label: "Shoes", icon: PACKING_ICONS.shoes },
  accessories: { label: "Accessories", icon: PACKING_ICONS.accessories },
  beauty: { label: "Beauty & hair", icon: PACKING_ICONS.beauty },
  toiletries: { label: "Toiletries", icon: PACKING_ICONS.toiletries },
  electronics: { label: "Electronics", icon: PACKING_ICONS.electronics },
  gear: { label: "Gear", icon: PACKING_ICONS.gear },
  other: { label: "Everything else", icon: PACKING_ICONS.other },
};

export const PACKING_CATEGORY_VALUES = Object.keys(
  PACKING_CATEGORIES,
) as PackingCategory[];

/** Files an item into a category from its name, so nobody has to pick one. */
export function guessCategory(name: string): PackingCategory {
  return fileItem(name).category;
}
