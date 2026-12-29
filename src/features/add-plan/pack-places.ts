import { lastThing } from "@/features/packing/last-thing";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { byPlace, guessBag, toSave } from "@/features/packing/room/where";
import { nameKey } from "@/features/packing/words";
import type { PackBag, PackingTo } from "./use-pack-way";

/**
 * Where the things on a line go. A bag picked by hand is meant for all of
 * them; else each goes where such things go, as in the packing page's own
 * line, and what lies in a bag already stays there. Fetched when the panel
 * first opens, for all the words it knows.
 */
export function placesFor(
  text: string,
  {
    bags,
    who,
    listed,
    open,
    picked,
  }: {
    bags: PackBag[];
    who: string | null;
    listed: PackingTo["listed"];
    /** The bag being looked at. */
    open: PackBag | null;
    /** Null for no bag, and undefined while nobody picked. */
    picked: PackBag | null | undefined;
  },
) {
  const liesIn = (name: string) => {
    const same = listed.find(
      (item) => item.person_id === who && nameKey(item.name) === nameKey(name),
    );
    return bags.find(({ id }) => id === same?.bag_id);
  };
  const placeFor = (name: string) => {
    if (picked !== undefined) return picked;
    return (!open && liesIn(name)) || guessBag(name, open, bags, who);
  };
  const parts = byPlace(parseQuickAdd(text), placeFor);
  const [typing] = parseQuickAdd(lastThing(text).typed);
  return {
    parts,
    to: toSave(parts),
    /** The bag for the one being typed. */
    last: typing ? placeFor(typing.name) : undefined,
  };
}
