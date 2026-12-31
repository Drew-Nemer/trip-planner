import type { PackingItem } from "@/lib/database.types";
import { type BagKind, type BagOnTrip, readKind } from "../bags";
import { whatItIs } from "../details";
import { headingOf } from "../headings";
import { type Closeness, closenessOf } from "./where";

/** What she said to "Which bag?", by the sort of thing it was about. */
export type SaidBags = Map<string, { closeness: Closeness; bagId: string }>;

type Thing = Pick<PackingItem, "name" | "category"> &
  Partial<Pick<PackingItem, "look">>;
type Place = Pick<BagOnTrip, "id" | "kind">;

/** The kinds that take whatever is packed away, the roomiest first. */
const ROOMY: readonly (readonly BagKind[])[] = [
  ["suitcase", "duffel"],
  ["carry_on", "backpack"],
];
const roomOf = ({ kind }: Place) => {
  const at = ROOMY.findIndex((kinds) => kinds.includes(readKind(kind)));
  return at < 0 ? ROOMY.length : at;
};

/**
 * What sort a thing is, or null for what is asked about each time, like a
 * laptop. Things under one heading go together, but a tripod isn't kept at
 * hand.
 */
function sortOf(item: Thing) {
  const { category } = item;
  const name = whatItIs(item);
  const closeness = closenessOf({ name, category });
  if (!closeness) return null;
  return { closeness, key: `${closeness}/${headingOf(name, category).key}` };
}

/** Keeps an answer for what comes next. */
export function keepSaid(said: SaidBags, item: Thing, bagId: string): void {
  const sort = sortOf(item);
  if (!sort) return;
  // Said again, it is the newest answer.
  said.delete(sort.key);
  said.set(sort.key, { closeness: sort.closeness, bagId });
}

/**
 * The bag a thing goes in by what she said before, or undefined to ask her.
 *
 * An answer holds for the things under the same heading. It holds for others
 * only where that is no surprise: clothes in the suitcase take the goggles
 * with them, and a passport in the purse the phone charger. Makeup in the
 * purse says nothing about goggles, nor an iPad in the suitcase about a
 * passport.
 */
export function saidBagFor(
  said: SaidBags,
  item: Thing,
  bags: Place[],
): string | undefined {
  const sort = sortOf(item);
  if (!sort) return undefined;
  const own = said.get(sort.key);
  if (own) return own.bagId;
  const most = Math.min(...bags.map(roomOf));
  const isBig = (id: string) =>
    bags.some((bag) => bag.id === id && roomOf(bag) === most);
  return [...said.values()].findLast(
    (one) =>
      one.closeness === sort.closeness &&
      isBig(one.bagId) === (sort.closeness === "packed-away"),
  )?.bagId;
}
