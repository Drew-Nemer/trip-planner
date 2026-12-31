import { groupByPerson } from "@/features/spaces/by-person";
import type { Bag, PackingItem, Person } from "@/lib/database.types";
import { type BagOnTrip, sortBags } from "./bags";
import {
  byKind,
  HEADINGS,
  type Heading,
  type HeadingKey,
  underHeadings,
} from "./headings";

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

/** Still-to-pack items first, alike things together, so the work left is on top. */
function byWorkLeft(a: PackingItem, b: PackingItem): number {
  return Number(a.packed) - Number(b.packed) || byWhatItIs(a, b);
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
export const byWhatItIs = (a: PackingItem, b: PackingItem): number =>
  byKind(a, b) || a.name.localeCompare(b.name);

/** More new things than these are a whole list, which is put in order. */
const A_FEW = 8;

/** With this many left or fewer, all of it is seen at once, without headings. */
export const SEEN_AT_ONCE = 5;

/** On the bed what is worn comes first, then what goes in around it. */
export const ON_THE_BED: readonly HeadingKey[] = [
  "clothing",
  "shoes",
  "accessories",
  "hair",
  "makeup",
  "beauty",
  "skin",
  "toiletries",
  "health",
  "documents",
  "electronics",
  "gear",
  "other",
];

export type Pile = { key: string; label: string | null; items: PackingItem[] };
export type Group = Heading & { items: PackingItem[] };

const byPlace = (a: Group, b: Group) =>
  ON_THE_BED.indexOf(a.key) - ON_THE_BED.indexOf(b.key);

/** Things in their groups, in the order those lie on the bed. */
export const inGroups = (items: PackingItem[]): Group[] =>
  underHeadings(items).sort(byPlace);

/**
 * The things still to pack as they lie on the bed, under one plain heading
 * each. The groups are also the names above them, to look at one alone. There
 * are none while so little is left, or all of one kind, that nobody has to
 * look for a thing.
 *
 * In a group the things of whoever uses this phone come first, then the shared
 * ones. What was added just now lies on top, clear of the panel it was typed
 * in.
 *
 * Packing a thing never changes the order of the others, or the next tap would
 * land on something else.
 */
export function layOnBed(
  left: PackingItem[],
  {
    all,
    me,
    isNew,
    open = null,
    isFew = left.length <= SEEN_AT_ONCE,
    hasTray = false,
  }: {
    /** Everything on the list. How many are new doesn't change by packing. */
    all: PackingItem[];
    me: string | null;
    isNew: (item: PackingItem) => boolean;
    /** The group looked at alone. It stays when the last of it is packed. */
    open?: HeadingKey | null;
    /** So little is left that it needs no headings. */
    isFew?: boolean;
    /**
     * A bag is looked into. Then the names stay however little is left: they
     * are the way back from one group in that bag to all of it.
     */
    hasTray?: boolean;
  },
): { groups: Group[]; piles: Pile[] } {
  const isWhole = all.filter(isNew).length > A_FEW;
  const fresh = isWhole ? [] : left.filter(isNew).reverse();
  const rest = (items: PackingItem[]) =>
    items.filter((item) => !fresh.includes(item));

  const rank = ({ person_id }: PackingItem) =>
    person_id === me ? 0 : person_id === null ? 1 : 2;
  const sorted = left.toSorted((a, b) => rank(a) - rank(b) || byWhatItIs(a, b));
  const groups: Group[] = underHeadings(sorted);
  if (open && !groups.some(({ key }) => key === open)) {
    groups.push({ key: open, label: HEADINGS[open], items: [] });
  }
  groups.sort(byPlace);
  if (isFew || groups.length < 2) {
    const items = [...fresh, ...rest(groups.flatMap(({ items }) => items))];
    return {
      groups: hasTray ? groups : [],
      piles: items.length > 0 ? [{ key: "all", label: null, items }] : [],
    };
  }
  return {
    groups,
    piles: [
      { key: "fresh", label: "Just added", items: fresh },
      ...groups.map((group) => ({ ...group, items: rest(group.items) })),
    ].filter(({ items }) => items.length > 0),
  };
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
 * A run of items under one small heading inside a group: a pocket of a bag.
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

/**
 * Lays the list out for a view. As a list, things stand under one plain
 * heading each, alike things together. By bag, the things not in a bag yet come first, as the pile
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
    return underHeadings(items).map((heading) =>
      block(heading.key, heading.label, [
        { key: "all", label: null, items: heading.items.sort(order) },
      ]),
    );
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
