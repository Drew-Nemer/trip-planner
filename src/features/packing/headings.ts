import type { PackingCategory, PackingItem } from "@/lib/database.types";
import { whatItIs } from "./details";
import { fileItem, kindOf, kindsOf, type PackingKind } from "./words";

/**
 * The plain headings things stand under, in the order a list shows them.
 * There is one step only: which kind of hair thing something is, the app
 * knows and nobody has to. A heading shows up once something is under it.
 */
export const HEADINGS = {
  documents: "Documents and money",
  health: "Health",
  clothing: "Clothing",
  shoes: "Shoes",
  accessories: "Accessories",
  hair: "Hair",
  makeup: "Makeup",
  beauty: "Beauty",
  skin: "Skin",
  toiletries: "Toiletries",
  electronics: "Electronics",
  gear: "Gear",
  other: "Other",
} as const;

export type HeadingKey = keyof typeof HEADINGS;
export type Heading = { key: HeadingKey; label: string };

export const HEADING_KEYS = Object.keys(HEADINGS) as HeadingKey[];

/** Kinds that stand under a heading of their own, not under their category's. */
const OF_KIND: Record<string, HeadingKey> = {
  "beauty/hair-tools": "hair",
  "beauty/hair-care": "hair",
  "toiletries/hair-wash": "hair",
  "beauty/makeup": "makeup",
  "toiletries/skin": "skin",
};

const headingOfKind = (
  category: PackingCategory,
  kind: Pick<PackingKind, "key"> | null | undefined,
): HeadingKey => OF_KIND[`${category}/${kind?.key}`] ?? category;

/**
 * The heading a name stands under. The category is the one that was saved
 * with it, which someone may have picked by hand; without one it goes by the
 * name alone. What nobody knows stands under Other.
 */
export function headingOf(name: string, category?: PackingCategory): Heading {
  const filed = category ?? fileItem(name).category;
  const key = headingOfKind(filed, kindOf(name, filed));
  return { key, label: HEADINGS[key] };
}

type Filed = Pick<PackingItem, "name" | "category"> &
  Partial<Pick<PackingItem, "look">>;

/** Sorting asks for the same few names over and over. */
const places = new Map<string, [number, number]>();
const MOST_PLACES = 2000;

/** Where a thing stands on a list: its heading, then its kind under that. */
function placeOf(item: Filed): [number, number] {
  const { category } = item;
  const name = whatItIs(item);
  const key = `${category}/${name}`;
  const known = places.get(key);
  if (known) return known;
  const kind = kindOf(name, category);
  const kinds = kindsOf(category);
  const place: [number, number] = [
    HEADING_KEYS.indexOf(headingOfKind(category, kind)),
    kind ? kinds.indexOf(kind) : kinds.length,
  ];
  if (places.size >= MOST_PLACES) places.clear();
  places.set(key, place);
  return place;
}

/** In the order of the headings, alike things together. */
export function byKind(a: Filed, b: Filed): number {
  const [headingA, kindA] = placeOf(a);
  const [headingB, kindB] = placeOf(b);
  return headingA - headingB || kindA - kindB;
}

/** These things under their headings, each once, in the order of a list. */
export function underHeadings<Item extends Filed>(
  items: Item[],
): (Heading & { items: Item[] })[] {
  const filed = Map.groupBy(
    items,
    (item) => headingOf(whatItIs(item), item.category).key,
  );
  return HEADING_KEYS.flatMap((key) => {
    const here = filed.get(key);
    return here ? [{ key, label: HEADINGS[key], items: here }] : [];
  });
}
