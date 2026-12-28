import type { PackingItem, Person } from "@/lib/database.types";
import { PACKING_CATEGORIES, PACKING_CATEGORY_VALUES } from "./categories";

/** Whose items to show: everyone's, one person's, or the shared ones. */
export type Who = "all" | "shared" | (string & {});
export type GroupBy = "category" | "bag";

export type PackingGroup = { key: string; label: string; items: PackingItem[] };

export function filterByWho(items: PackingItem[], who: Who): PackingItem[] {
  if (who === "all") return items;
  if (who === "shared") return items.filter((item) => !item.person_id);
  return items.filter((item) => item.person_id === who);
}

/** Still-to-pack items first, then alphabetical, so the work left is on top. */
function byWorkLeft(a: PackingItem, b: PackingItem): number {
  return Number(a.packed) - Number(b.packed) || a.name.localeCompare(b.name);
}

export function groupItems(items: PackingItem[], by: GroupBy): PackingGroup[] {
  const keyOf = (item: PackingItem) =>
    by === "bag" ? (item.bag ?? "") : item.category;
  const keys =
    by === "bag"
      ? // Named bags alphabetically, then the items not in a bag yet.
        [...new Set(items.map(keyOf))].sort(
          (a, b) => Number(a === "") - Number(b === "") || a.localeCompare(b),
        )
      : PACKING_CATEGORY_VALUES;

  return keys
    .map((key) => ({
      key,
      label:
        by === "bag"
          ? key || "No bag yet"
          : PACKING_CATEGORIES[key as keyof typeof PACKING_CATEGORIES].label,
      items: items.filter((item) => keyOf(item) === key).sort(byWorkLeft),
    }))
    .filter((group) => group.items.length > 0);
}

export function progress(items: PackingItem[]) {
  const packed = items.filter((item) => item.packed).length;
  return {
    packed,
    total: items.length,
    done: items.length > 0 && packed === items.length,
  };
}

export function personName(people: Person[], personId: string | null) {
  return people.find((person) => person.id === personId)?.name ?? null;
}
