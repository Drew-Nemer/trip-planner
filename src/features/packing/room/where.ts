import type { Bag, PackingCategory } from "@/lib/database.types";
import { type BagKind, readKind } from "../bags";
import { guessCategory } from "../categories";

/** What a small bag is for, so that a toothbrush finds its way by itself. */
const HOLDS: Partial<Record<BagKind, readonly PackingCategory[]>> = {
  toiletry: ["toiletries", "beauty", "health"],
};

/**
 * The bag a thing most likely goes in: a small bag made for that kind of
 * thing, else the bag that is open, else none. Someone's own toiletry bag
 * comes before a shared one, and another person's is never meant.
 */
export function guessBag<Some extends Pick<Bag, "id" | "kind" | "person_id">>(
  name: string,
  open: Some | null,
  bags: Some[],
  who: string | null,
): Some | null {
  const category = guessCategory(name);
  const holds = (bag: Some) =>
    HOLDS[readKind(bag.kind)]?.includes(category) ?? false;
  // In a small bag, what is typed is for that bag, whatever it is.
  if (open && readKind(open.kind) in HOLDS) return open;
  const owner = who ?? open?.person_id ?? null;
  const fits = bags.filter(
    (bag) => holds(bag) && (bag.person_id === null || bag.person_id === owner),
  );
  return fits.find((bag) => bag.person_id !== null) ?? fits[0] ?? open;
}
