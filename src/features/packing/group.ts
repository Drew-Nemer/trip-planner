import { groupByPerson } from "@/features/spaces/by-person";
import type {
  Bag,
  PackingCategory,
  PackingItem,
  Person,
} from "@/lib/database.types";
import { type BagOnTrip, sortBags } from "./bags";
import { PACKING_CATEGORIES, PACKING_CATEGORY_VALUES } from "./categories";
import { kindOf, kindsOf } from "./words";

/** Whose items to show: everyone's, one person's, or the shared ones. */
export type Who = "all" | "shared" | (string & {});

export function filterByWho(items: PackingItem[], who: Who): PackingItem[] {
  if (who === "all") return items;
  if (who === "shared") return items.filter((item) => !item.person_id);
  return items.filter((item) => item.person_id === who);
}

/** What is in none of these bags, one that stays at home included. */
export function inNoBag(items: PackingItem[], bags: Bag[]): PackingItem[] {
  return items.filter((item) => !bags.some((bag) => bag.id === item.bag_id));
}

/** Still-to-pack items first, then alphabetical, so the work left is on top. */
function byWorkLeft(a: PackingItem, b: PackingItem): number {
  return Number(a.packed) - Number(b.packed) || a.name.localeCompare(b.name);
}

export function progress(items: PackingItem[]) {
  const packed = items.filter((item) => item.packed).length;
  return {
    packed,
    total: items.length,
    done: items.length > 0 && packed === items.length,
  };
}

/** By kind of thing, in the order of the list, and by name in each. */
function byWhatItIs(a: PackingItem, b: PackingItem): number {
  const place = ({ name, category }: PackingItem) => {
    const kind = kindOf(name, category);
    const kinds = kindsOf(category);
    return [
      PACKING_CATEGORY_VALUES.indexOf(category),
      kind ? kinds.indexOf(kind) : kinds.length,
    ];
  };
  const [ofA, kindA] = place(a);
  const [ofB, kindB] = place(b);
  return ofA - ofB || kindA - kindB || a.name.localeCompare(b.name);
}

/** More than these at once are a whole list, which is put in order. */
const A_FEW = 8;

export type Pile = { key: string; label: string | null; items: PackingItem[] };

/**
 * What lies on the quilt: what was added just now, then the things of whoever
 * uses this phone, the shared ones, and everybody else's. Alike things lie
 * together. With only one person's things there is nothing to tell apart.
 */
export function layOnQuilt(
  loose: PackingItem[],
  {
    people,
    me,
    isNew,
  }: {
    people: Person[];
    me: string | null;
    isNew: (item: PackingItem) => boolean;
  },
): Pile[] {
  const typed = loose.filter(isNew).reverse();
  const fresh = typed.length > A_FEW ? [] : typed;
  const known = loose.filter((item) => !fresh.includes(item)).sort(byWhatItIs);
  const groups = groupByPerson(known, people, "Shared");
  if (groups.length < 2) {
    return [{ key: "all", label: null, items: [...fresh, ...known] }];
  }
  const rank = (key: string) => (key === me ? 0 : key === "unowned" ? 1 : 2);
  return [
    { key: "fresh", label: "Just added", items: fresh },
    ...groups.sort((a, b) => rank(a.key) - rank(b.key)),
  ].filter(({ items }) => items.length > 0);
}

/** The ways to group the same list: by kind of thing, by bag, by owner. */
export type PackingView = "list" | "bags" | "people";

/** Which of the things to show. "loose" is what is not in a bag yet. */
export const PACKING_SHOWS = ["all", "left", "packed", "loose"] as const;
export type PackingShow = (typeof PACKING_SHOWS)[number];

export function toPackingShow(value: string | undefined): PackingShow {
  return PACKING_SHOWS.find((show) => show === value) ?? "all";
}

export function filterByShow(
  items: PackingItem[],
  show: PackingShow,
): PackingItem[] {
  if (show === "left") return items.filter((item) => !item.packed);
  if (show === "packed") return items.filter((item) => item.packed);
  if (show === "loose") return items.filter((item) => !item.bag_id);
  return items;
}

/** The order inside a group. */
export const PACKING_SORTS = ["left", "name", "new"] as const;
export type PackingSort = (typeof PACKING_SORTS)[number];

export function toPackingSort(value: string | undefined): PackingSort {
  return PACKING_SORTS.find((sort) => sort === value) ?? "left";
}

const ORDERS: Record<PackingSort, (a: PackingItem, b: PackingItem) => number> =
  {
    left: byWorkLeft,
    name: (a, b) => a.name.localeCompare(b.name),
    new: (a, b) =>
      b.created_at.localeCompare(a.created_at) || a.name.localeCompare(b.name),
  };

/**
 * A run of items under one small heading inside a group: a pocket of a bag,
 * or a kind of thing in a category (underwear and hosiery, hair tools).
 */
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
  bag?: BagOnTrip | null;
  sections: PackingSection[];
  total: number;
  /** How many are still to pack. */
  left: number;
};

function block(
  key: string,
  label: string,
  sections: PackingSection[],
  bag?: BagOnTrip | null,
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

/** A category shorter than this reads fine as one run. */
const SPLIT_FROM = 6;

/**
 * Splits a long category into its kinds, worked out from each thing's name,
 * with whatever the name gives no clue about last. A short category, or one
 * that holds a single kind, stays flat: a heading over two things is noise.
 */
function byKind(
  items: PackingItem[],
  category: PackingCategory,
): PackingSection[] {
  const flat = [{ key: "all", label: null, items }];
  if (items.length < SPLIT_FROM) return flat;
  const filed = items.map((item) => ({
    item,
    kind: kindOf(item.name, category)?.key ?? null,
  }));
  const of = (kind: string | null) =>
    filed.filter((entry) => entry.kind === kind).map((entry) => entry.item);
  const sections = [
    ...kindsOf(category).map((kind) => ({
      key: `kind:${kind.key}`,
      label: kind.label,
      items: of(kind.key),
    })),
    { key: "kind:other", label: "Other", items: of(null) },
  ].filter((section) => section.items.length > 0);
  return sections.length > 1 ? sections : flat;
}

/**
 * Lays the list out for a view. As a list, a long category is split into
 * its kinds. By bag, the things not in a bag yet come first, as the pile
 * still to be put somewhere, then every bag that is coming on the trip, empty
 * ones too, each split into its pockets with the loose items on top.
 */
export function layOutPacking(
  items: PackingItem[],
  view: PackingView,
  people: Person[],
  {
    bags = [],
    sort = "left",
  }: {
    /** The bags coming on the trip. */
    bags?: BagOnTrip[];
    sort?: PackingSort;
  } = {},
): PackingBlock[] {
  const order = ORDERS[sort];
  if (view === "people") {
    return groupByPerson(items, people, "Shared").map((group) =>
      block(group.key, group.label, [
        { key: "all", label: null, items: [...group.items].sort(order) },
      ]),
    );
  }
  if (view === "list") {
    return PACKING_CATEGORY_VALUES.flatMap((category) => {
      const here = items.filter((item) => item.category === category);
      if (here.length === 0) return [];
      return block(
        category,
        PACKING_CATEGORIES[category].label,
        byKind(here.sort(order), category),
      );
    });
  }
  const loose = inNoBag(items, bags).sort(order);
  return [
    ...(loose.length > 0
      ? [
          block(
            "no-bag",
            "No bag yet",
            [{ key: "loose", label: null, items: loose }],
            null,
          ),
        ]
      : []),
    ...sortBags(bags, people).map((bag) => {
      const inBag = items.filter((item) => item.bag_id === bag.id);
      // The bag's own pockets in its order, then any name it does not list.
      const pockets = [
        ...bag.pockets,
        ...[...new Set(inBag.flatMap((item) => item.pocket ?? []))]
          .filter((pocket) => !bag.pockets.includes(pocket))
          .sort(alphabetical),
      ];
      return block(
        `bag:${bag.id}`,
        bag.name,
        [
          {
            key: "loose",
            label: null,
            items: inBag.filter((item) => !item.pocket).sort(order),
          },
          ...pockets.map((pocket) => ({
            key: `pocket:${pocket}`,
            label: pocket,
            items: inBag.filter((item) => item.pocket === pocket).sort(order),
          })),
        ].filter((section) => section.items.length > 0),
        bag,
      );
    }),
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
