import {
  Backpack,
  Droplets,
  FileText,
  Footprints,
  Gem,
  type LucideIcon,
  Package,
  Pill,
  Plug,
  Shirt,
  Sparkles,
} from "lucide-react";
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
  documents: { label: "Documents & money", icon: FileText },
  health: { label: "Health", icon: Pill },
  clothing: { label: "Clothing", icon: Shirt },
  shoes: { label: "Shoes", icon: Footprints },
  accessories: { label: "Accessories", icon: Gem },
  beauty: { label: "Beauty & hair", icon: Sparkles },
  toiletries: { label: "Toiletries", icon: Droplets },
  electronics: { label: "Electronics", icon: Plug },
  gear: { label: "Gear", icon: Backpack },
  other: { label: "Everything else", icon: Package },
};

export const PACKING_CATEGORY_VALUES = Object.keys(
  PACKING_CATEGORIES,
) as PackingCategory[];

/** Files an item into a category from its name, so nobody has to pick one. */
export function guessCategory(name: string): PackingCategory {
  return fileItem(name).category;
}
