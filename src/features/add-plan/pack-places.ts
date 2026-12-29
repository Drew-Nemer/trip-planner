import { lastThing } from "@/features/packing/last-thing";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { byPlace, guessBag, toSave } from "@/features/packing/room/where";
import type { PackBag } from "./use-pack-way";

/**
 * Where the things on a line go. A bag picked by hand is meant for all of
 * them; else each goes where such things go, as in the packing page's own
 * line. Fetched when the panel first opens, for all the words it knows.
 */
export function placesFor(
  text: string,
  {
    bags,
    who,
    open,
    picked,
  }: {
    bags: PackBag[];
    who: string | null;
    /** The bag being looked at. */
    open: PackBag | null;
    /** Null for no bag, and undefined while nobody picked. */
    picked: PackBag | null | undefined;
  },
) {
  const placeFor = (name: string) =>
    picked === undefined ? guessBag(name, open, bags, who) : picked;
  const parts = byPlace(parseQuickAdd(text), placeFor);
  const [typing] = parseQuickAdd(lastThing(text).typed);
  return {
    parts,
    to: toSave(parts),
    /** The bag for the one being typed. */
    last: typing ? placeFor(typing.name) : undefined,
  };
}
