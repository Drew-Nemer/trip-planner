import type { Bag, PackingItem } from "@/lib/database.types";
import { guessCategory } from "./categories";
import type { Leg } from "./leg";
import type { QuickItem } from "./quick-add";
import { plain, startsAWord } from "./words";

/** Fewer letters than this say too little to look for. */
export const ENOUGH = 2;

/** The things on the list whose name has a word starting with what is typed. */
export function findThings<Item extends Pick<PackingItem, "name">>(
  items: Item[],
  typed: string,
): Item[] {
  const words = plain(typed);
  if (words.length < ENOUGH) return [];
  return items.filter(({ name }) => {
    const known = plain(name);
    return known.startsWith(words) || startsAWord(known, words);
  });
}

const DRAFT = "new:";
/** A thing that is shown but not saved yet, so it cannot be moved or changed. */
export const isDraft = (id: string) => id.startsWith(DRAFT);

export type Typed = {
  /** To show before it is saved, by id. */
  changes: Map<string, Partial<PackingItem>>;
  fresh: PackingItem[];
  /** On the list already, and now meant for the bag being typed into. */
  moved: PackingItem[];
  /** In that bag already. */
  here: PackingItem[];
};

/**
 * What typing these names does to the list, so it can show at once. It
 * follows what `add` in `actions.ts` saves: a name already on that person's
 * list is not listed twice, it moves to the bag being typed into.
 */
export function readTyped(
  typed: QuickItem[],
  {
    items,
    owners,
    bag,
    leg,
    tripId,
  }: {
    items: PackingItem[];
    owners: (string | null)[];
    bag: Pick<Bag, "id" | "name"> | null;
    leg: Leg;
    tripId: string;
  },
): Typed {
  const result: Typed = {
    changes: new Map(),
    fresh: [],
    moved: [],
    here: [],
  };
  const where = bag
    ? { bag_id: bag.id, bag: bag.name, pocket: null }
    : { bag_id: null, bag: null, pocket: null };
  // What is typed on the way home was got on the trip, and is only compared
  // with other things got there.
  const onTrip = leg === "home";
  const known = items.filter((item) => item.home_only === onTrip);
  for (const owner of owners) {
    for (const { name, quantity } of typed) {
      const same = known.find(
        (item) =>
          item.person_id === owner &&
          item.name.trim().toLowerCase() === name.toLowerCase(),
      );
      if (!same) {
        const id = `${DRAFT}${owner ?? ""}:${name.toLowerCase()}`;
        const thing: PackingItem = {
          id,
          space_id: "",
          trip_id: tripId,
          name,
          category: guessCategory(name),
          person_id: owner,
          ...where,
          details: {},
          size: null,
          slot: null,
          look: null,
          quantity,
          packed: false,
          packed_at: null,
          home: null,
          home_at: null,
          home_only: onTrip,
          created_at: new Date().toISOString(),
        };
        if (!result.changes.has(id)) result.fresh.push(thing);
        result.changes.set(id, thing);
        continue;
      }
      const more = Math.max(quantity, same.quantity);
      if (bag && same.bag_id !== bag.id) {
        result.moved.push(same);
        result.changes.set(same.id, { ...where, quantity: more });
      } else {
        result.here.push(same);
        if (more > same.quantity) {
          result.changes.set(same.id, { quantity: more });
        }
      }
    }
  }
  return result;
}
