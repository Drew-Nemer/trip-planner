import { fileItem, kindOf } from "@/features/packing/words";
import type { CheckedThing } from "./check";

/** One place on the shelf: a thing, or a few of a kind that go in together. */
export type Pile = { key: string; name: string; things: CheckedThing[] };

/** As many as can be taken in at a look, each on its own. */
const MOST = 5;
/**
 * What lives together in one pouch. Medication, chargers and glasses always
 * stand alone: each of those is one to miss.
 */
const POUCHES = new Set(["teeth", "skin", "makeup", "hair-tools"]);

/** The shelf's things in order, with a pouch as one of them when it is full. */
export function pilesOf(
  things: CheckedThing[],
  names: ReadonlyMap<string, string>,
): Pile[] {
  const piles = new Map<string, Pile>();
  for (const thing of things) {
    const { item } = thing;
    const { kind } = fileItem(item.name);
    const pouch =
      things.length > MOST && !item.home_only && kind && POUCHES.has(kind);
    const key = pouch ? kind : item.id;
    const pile = piles.get(key);
    if (pile) {
      pile.name = kindOf(item.name, item.category)?.label ?? pile.name;
      pile.things.push(thing);
    } else {
      const name = names.get(item.id) ?? item.name;
      piles.set(key, { key, name, things: [thing] });
    }
  }
  return [...piles.values()];
}
