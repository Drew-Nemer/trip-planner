import type { PackingItem } from "@/lib/database.types";
import { headingOf } from "../headings";
import { nameKey } from "../words";
import type { Suggestion } from "./suggest";

/**
 * What a trip goes wrong without, or what can't be bought on the way, first
 * things first. A call of ours, and easy to change.
 */
export const HARDEST = [
  "Passport",
  "ID",
  "Driver's license",
  "Medication",
  "Toothbrush",
  "Charging blocks",
];

/** How many things "Forgot anything?" asks about at once. */
const PLACES = 4;

type Listed = Pick<PackingItem, "name"> &
  Partial<Pick<PackingItem, "category">>;

/**
 * What to ask about when the bags are nearly full, best first: what is hardest
 * to do without, then one of each kind of thing the list has nothing of, then
 * the rest. More of what is on the list already was not forgotten.
 */
export function lastLook(found: Suggestion[], own: Listed[]): Suggestion[] {
  const listed = new Set(own.map(({ name }) => nameKey(name)));
  const most = found.filter(
    ({ name, often, isExtra }) =>
      !often && !isExtra && !listed.has(nameKey(name)),
  );
  const hardest = HARDEST.flatMap(
    (hard) => most.find(({ name }) => name === hard) ?? [],
  );
  const kinds = new Set(
    [...own, ...hardest].map(
      (one: Listed) => headingOf(one.name, one.category).key,
    ),
  );
  const missing = most.filter(({ name }) => {
    const { key } = headingOf(name);
    if (kinds.has(key)) return false;
    kinds.add(key);
    return true;
  });
  return [...new Set([...hardest, ...missing, ...most])];
}

/**
 * Which name stands in which place. One that is taken makes room for the next
 * one in its own place, so the others never slide under a finger. Until she
 * stops tapping nothing new comes at all; `coming` has the keys of what she
 * took by then. Null is a place that stays empty for that long.
 */
export function inPlaces(
  before: (string | null)[],
  best: string[],
  coming: ReadonlySet<string>,
): (string | null)[] {
  const here = before.map((name) =>
    name !== null && (best.includes(name) || coming.has(nameKey(name)))
      ? name
      : null,
  );
  if (coming.size > 0 && before.length > 0) return here;
  const next = best.filter((name) => !here.includes(name));
  const filled = here.map((name) => name ?? next.shift() ?? null);
  return [...filled, ...next].filter((name) => name !== null).slice(0, PLACES);
}

/**
 * Whether there are ideas that stand in no place, for the button that shows
 * them all. Not by how many there are: that goes down with every tap, and the
 * button would go in between two of them, with all above it sliding down.
 */
export const hasOthers = (places: (string | null)[], best: string[]) =>
  best.some((name) => !places.includes(name));
