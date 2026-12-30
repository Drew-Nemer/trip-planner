import { slotFor } from "@/features/outfits/garments";
import type { PackingItem } from "@/lib/database.types";
import { whatItIs } from "../details";
import { kindOf } from "../words";
import { type Lying, steady } from "./lay";

/**
 * A full bag as piles. From about sixteen things on, a picture each would be
 * too small to know and to hit, so things of one kind lie on one pile with
 * its name and count, and a tap spreads the pile.
 */

/** In the order they lie, from the back: long clothes first, small things last. */
const PILES = {
  coats: "Coats",
  sweaters: "Sweaters",
  dresses: "Dresses",
  bottoms: "Bottoms",
  tops: "Tops",
  sleepwear: "Sleepwear",
  swim: "Sportswear",
  underwear: "Underwear",
  shoes: "Shoes",
  accessories: "Accessories",
  jewelry: "Jewelry",
  toiletries: "Toiletries",
  beauty: "Beauty",
  health: "Health",
  electronics: "Electronics",
  documents: "Documents",
  gear: "Gear",
  extras: "Extras",
} as const;

type PileKey = keyof typeof PILES;
const ORDER = Object.keys(PILES) as PileKey[];

/** Clothes have a pile of their own even for one; other single things share. */
const CLOTHES = new Set<PileKey>([
  "coats",
  "sweaters",
  "dresses",
  "bottoms",
  "tops",
  "sleepwear",
  "swim",
  "underwear",
  "shoes",
]);

/** Always there by name: nobody may have to look for medicine. */
const NEVER_SHARED = new Set<PileKey>(["health"]);

const KNIT =
  /sweater|cardigan|hoodie|sweatshirt|pullover|jumper|fleece|turtleneck|\bknit|quarter[- ]zip|crewneck/;

type Named = Pick<PackingItem, "name" | "category" | "slot"> &
  Partial<Pick<PackingItem, "look">>;

/** Which pile a thing goes on. */
export function pileOf(item: Named): PileKey {
  const what = whatItIs(item);
  if (item.category === "shoes") return "shoes";
  if (item.category === "accessories") {
    return kindOf(what, "accessories")?.key === "jewelry"
      ? "jewelry"
      : "accessories";
  }
  if (item.category === "other") return "extras";
  if (item.category !== "clothing") return item.category;
  const kind = kindOf(what, "clothing")?.key;
  if (kind === "underwear" || kind === "sleepwear" || kind === "swim") {
    return kind;
  }
  const slot = slotFor(item);
  if (slot === "dress") return "dresses";
  if (slot === "bottom") return "bottoms";
  if (slot === "under") return "underwear";
  if (slot === "accessory" || slot === "bag") return "accessories";
  if (slot === "shoes") return "shoes";
  if (KNIT.test(what.toLowerCase())) return "sweaters";
  return slot === "layer" ? "coats" : "tops";
}

export type Pile<Item extends Named = PackingItem> = {
  key: string;
  label: string;
  /** Which kinds lie on it: "Extras" can hold a few. */
  kinds: string[];
  /** The last one in comes last, and lies on top. */
  items: Item[];
};

const SWIM = /swim|bikini|tankini|trunks|bathing|cover-?up|rash ?guard/i;

/** "Skirts" when that is all there is, else what they have in common. */
function labelOf(key: PileKey, items: Named[]): string {
  if (key === "swim" && items.every((item) => SWIM.test(whatItIs(item)))) {
    return "Swimwear";
  }
  if (key !== "bottoms") return PILES[key];
  const skirts = items.filter((item) => /skirt/i.test(whatItIs(item))).length;
  if (skirts === items.length) return "Skirts";
  return skirts === 0 ? "Pants" : PILES.bottoms;
}

/** The piles these things make, at most `most` of them. */
export function pilesOf<Item extends Named>(
  items: Item[],
  most: number,
): Pile<Item>[] {
  const byKind = new Map<PileKey, Item[]>();
  for (const item of items) {
    const key = pileOf(item);
    byKind.set(key, [...(byKind.get(key) ?? []), item]);
  }
  const kinds = ORDER.filter((key) => byKind.has(key));
  const sizeOf = (key: PileKey) => byKind.get(key)?.length ?? 0;
  const shared = new Set(
    kinds.filter(
      (key) =>
        key === "extras" ||
        (!CLOTHES.has(key) && !NEVER_SHARED.has(key) && sizeOf(key) === 1),
    ),
  );
  // One thing alone is not better off as "Extras".
  if (shared.size === 1 && !shared.has("extras")) shared.clear();
  const count = () => kinds.length - shared.size + (shared.size > 0 ? 1 : 0);
  // The smallest go first, and of those the ones that lie in front.
  const smallest = kinds
    .filter((key) => !shared.has(key) && !NEVER_SHARED.has(key))
    .reverse()
    .sort(
      (a, b) =>
        Number(CLOTHES.has(a)) - Number(CLOTHES.has(b)) ||
        sizeOf(a) - sizeOf(b),
    );
  while (count() > most) {
    const next = smallest.shift();
    if (!next) break;
    shared.add(next);
  }
  const alone = kinds
    .filter((key) => !shared.has(key))
    .map((key) => {
      const some = byKind.get(key) ?? [];
      return { key, label: labelOf(key, some), kinds: [key], items: some };
    });
  if (shared.size === 0) return alone;
  return [
    ...alone,
    {
      key: "extras",
      label: PILES.extras,
      kinds: [...shared],
      items: items.filter((item) => shared.has(pileOf(item))),
    },
  ];
}

/** The pile an address names, also when it would now be part of another. */
export function pileNamed<Item extends Named>(
  key: string | null,
  piles: Pile<Item>[],
): Pile<Item> | null {
  if (!key || !Object.hasOwn(PILES, key)) return null;
  const pile = piles.find((one) => one.key === key);
  if (pile) return pile;
  const from = piles.find((one) => one.kinds.includes(key));
  const items = from?.items.filter((item) => pileOf(item) === key) ?? [];
  return { key, label: labelOf(key as PileKey, items), kinds: [key], items };
}

/** The name of a pile for the strip, which only knows the address. */
export function pileLabel<Item extends Named>(
  key: string | null,
  items: Item[],
): string | null {
  return (
    pileNamed(key, pilesOf(items, Number.POSITIVE_INFINITY))?.label ?? null
  );
}

/** From this many things on they lie in piles, until there are far fewer. */
const PILED = 16;
const UNPILED = 12;
/** Two or three piles leave a bag all but empty: a toiletry bag's things lie
    side by side for as long as a thumb can still hit them. */
const FEW_PILES = 4;
const CROWD = 30;

/** Whether the bag shows piles, given that it did or did not until now. */
export function isPiled(piles: { items: unknown[] }[], was = false): boolean {
  const count = piles.reduce((sum, { items }) => sum + items.length, 0);
  return count >= (piles.length < FEW_PILES ? CROWD : was ? UNPILED : PILED);
}

/** The inside of an open bag, and how its rows are made up. */
export type Floor = {
  width: number;
  height: number;
  /** How much larger than usual things are drawn in it. */
  scale: number;
  /** How many piles and how many organizers go side by side. */
  piles: number;
  organizers: number;
};

export type Cell = { x: number; y: number; w: number; h: number };

/** Rows as equal as they can be, the longer ones at the back. */
function rowsOf(count: number, across: number): number[] {
  const rows = Math.ceil(count / across);
  return Array.from({ length: rows }, (_, at) =>
    Math.ceil((count - at) / rows),
  );
}

/** A row of organizers is lower than a row of clothes. */
const LOWER = 0.72;
const BETWEEN = 4;

/** A place for each pile, then one for each organizer in front of them. */
export function layPiles(
  piles: number,
  organizers: number,
  floor: Floor,
): { piles: Cell[]; organizers: Cell[] } {
  const across =
    organizers > floor.organizers * 2 ? floor.organizers + 1 : floor.organizers;
  const behind = rowsOf(piles, floor.piles);
  const front = rowsOf(organizers, across);
  const shares = behind.length + front.length * LOWER;
  const free =
    floor.height - BETWEEN * Math.max(0, behind.length + front.length - 1);
  let y = 0;
  const place = (count: number, height: number): Cell[] => {
    const w = floor.width / count;
    const cells = Array.from({ length: count }, (_, at) => ({
      x: at * w,
      y,
      w,
      h: height,
    }));
    y += height + BETWEEN;
    return cells;
  };
  return {
    piles: behind.flatMap((count) => place(count, free / shares)),
    organizers: front.flatMap((count) => place(count, (free * LOWER) / shares)),
  };
}

export type Fanned = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  turn: number;
};

/** How many things of a pile are in sight. */
const IN_SIGHT = 3;
/** How much of a thing shows from behind the one on top of it. */
const PEEKS = 0.52;
/** Small things are drawn larger, but not until they are blurred. */
const LARGEST = 1.2;

/**
 * How the top things of a pile lie in its place, the ones behind first. The
 * newest lies in front, at the left, and the others look out from behind it.
 */
export function fan(things: Lying[], cell: Cell, scale: number): Fanned[] {
  const top = things.slice(-IN_SIGHT).reverse();
  if (top.length === 0) return [];
  const across = top.reduce(
    (sum, { w }, at) => sum + (at === 0 ? w : w * PEEKS),
    0,
  );
  const tallest = Math.max(...top.map(({ h }) => h));
  const by = Math.min(
    cell.h / tallest,
    (cell.w - BETWEEN * 2) / across,
    LARGEST * scale,
  );
  let right = cell.x + (cell.w - across * by) / 2;
  const middle = cell.y + (cell.h - tallest * by) / 2;
  return top
    .map(({ id, w, h }, at) => {
      right += (at === 0 ? w : w * PEEKS) * by;
      return {
        id,
        x: right - w * by,
        y: middle + ((tallest - h) * by) / 2,
        w: w * by,
        h: h * by,
        turn: Math.round((steady(id) * 2 - 1) * 40) / 10 + at * 2,
      };
    })
    .reverse();
}
