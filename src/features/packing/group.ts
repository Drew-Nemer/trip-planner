import { groupByPerson } from "@/features/spaces/by-person";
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

/** The ways to look at the same list: by kind of thing, by bag, by owner. */
export const PACKING_VIEWS = ["list", "bags", "people"] as const;
export type PackingView = (typeof PACKING_VIEWS)[number];

export function toPackingView(value: string | undefined): PackingView {
  return PACKING_VIEWS.find((view) => view === value) ?? "list";
}

/** A run of items under one heading inside a group: a pocket of a bag. */
export type PackingSection = {
  key: string;
  /** Null for the items that sit loose in the group. */
  label: string | null;
  items: PackingItem[];
};

export type PackingBlock = {
  key: string;
  label: string;
  /** The bag this block stands for in the bags view; null is "not in a bag". */
  bag?: string | null;
  sections: PackingSection[];
  total: number;
  /** How many are still to pack. */
  left: number;
};

function block(
  key: string,
  label: string,
  sections: PackingSection[],
  bag?: string | null,
): PackingBlock {
  const items = sections.flatMap((section) => section.items);
  return {
    key,
    label,
    bag,
    sections,
    total: items.length,
    left: items.filter((item) => !item.packed).length,
  };
}

const alphabetical = (a: string, b: string) => a.localeCompare(b);

/** The bags in use, in the order they are shown. */
export function bagNames(items: PackingItem[]): string[] {
  return [...new Set(items.flatMap((item) => item.bag ?? []))].sort(
    alphabetical,
  );
}

/** Each bag's pockets, by bag name. */
export function pocketNames(items: PackingItem[]): Record<string, string[]> {
  const pockets: Record<string, Set<string>> = {};
  for (const item of items) {
    if (!item.bag || !item.pocket) continue;
    pockets[item.bag] ??= new Set();
    pockets[item.bag].add(item.pocket);
  }
  return Object.fromEntries(
    Object.entries(pockets).map(([bag, names]) => [
      bag,
      [...names].sort(alphabetical),
    ]),
  );
}

/**
 * Lays the list out for a view. By bag, the things not in a bag yet come
 * first, as the pile still to be put somewhere, and each bag is split into
 * its pockets with the loose items on top.
 */
export function layOutPacking(
  items: PackingItem[],
  view: PackingView,
  people: Person[],
): PackingBlock[] {
  if (view === "people") {
    return groupByPerson(items, people, "Shared").map((group) =>
      block(group.key, group.label, [
        { key: "all", label: null, items: [...group.items].sort(byWorkLeft) },
      ]),
    );
  }
  if (view === "list") {
    return groupItems(items, "category").map((group) =>
      block(group.key, group.label, [
        { key: "all", label: null, items: group.items },
      ]),
    );
  }
  const loose = items.filter((item) => !item.bag).sort(byWorkLeft);
  const bags = bagNames(items).map((bag) => {
    const inBag = items.filter((item) => item.bag === bag);
    const pockets = [
      ...new Set(inBag.flatMap((item) => item.pocket ?? [])),
    ].sort(alphabetical);
    return block(
      `bag:${bag}`,
      bag,
      [
        {
          key: "loose",
          label: null,
          items: inBag.filter((item) => !item.pocket).sort(byWorkLeft),
        },
        ...pockets.map((pocket) => ({
          key: `pocket:${pocket}`,
          label: pocket,
          items: inBag
            .filter((item) => item.pocket === pocket)
            .sort(byWorkLeft),
        })),
      ].filter((section) => section.items.length > 0),
      bag,
    );
  });
  return [
    ...(loose.length > 0
      ? [
          block(
            "no-bag",
            "Not in a bag yet",
            [{ key: "loose", label: null, items: loose }],
            null,
          ),
        ]
      : []),
    ...bags,
  ];
}

/** What nobody wants to arrive without comes first. */
const ESSENTIALS = ["documents", "health", "electronics"];

/**
 * The things still to pack, as a few words for a summary line: "Passport,
 * Phone charger, Snow boots and 9 more". Null once everything is packed.
 */
export function whatIsLeft(items: PackingItem[], show = 3): string | null {
  const rank = (item: PackingItem) => {
    const index = ESSENTIALS.indexOf(item.category);
    return index === -1 ? ESSENTIALS.length : index;
  };
  const names = [
    ...new Set(
      items
        .filter((item) => !item.packed)
        .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name))
        .map((item) => item.name),
    ),
  ];
  if (names.length === 0) return null;
  const more = names.length - show;
  return more > 0
    ? `${names.slice(0, show).join(", ")} and ${more} more`
    : names.join(", ");
}
