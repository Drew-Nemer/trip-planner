import type { Bag, PackingItem } from "@/lib/database.types";
import { guessCategory } from "./categories";
import { detailsOf } from "./details";
import { withWhom } from "./gift";
import type { Leg } from "./leg";
import type { QuickItem } from "./quick-add";
import { nameKey, plain } from "./words";

/** Fewer letters than this say too little to look for. */
export const ENOUGH = 2;

/**
 * The things on the list that have a word starting with each word typed, in
 * any order: "black glov" finds Black leather gloves.
 */
export function findThings<Item extends Pick<PackingItem, "name">>(
  items: Item[],
  typed: string,
): Item[] {
  const words = plain(typed);
  if (words.length < ENOUGH) return [];
  // The longest first, so "belt b" is a belt bag and not any belt.
  const longest = words.split(" ").sort((a, b) => b.length - a.length);
  return items.filter(({ name }) => {
    const left = plain(name).split(/[\s-]+/);
    return longest.every((word) => {
      const at = left.findIndex((one) => one.startsWith(word));
      if (at >= 0) left.splice(at, 1);
      return at >= 0;
    });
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
  /** Was not coming, and now is again. */
  back: PackingItem[];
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
    gone = [],
    owners,
    bag,
    leg,
    tripId,
  }: {
    items: PackingItem[];
    /** What is not coming, which typing brings back. */
    gone?: PackingItem[];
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
    back: [],
  };
  const where = bag
    ? { bag_id: bag.id, bag: bag.name, pocket: null }
    : { bag_id: null, bag: null, pocket: null };
  // What is typed on the way home was got on the trip, and is only compared
  // with other things got there.
  const onTrip = leg === "home";
  const known = [...items, ...gone].filter((item) => item.home_only === onTrip);
  // "Maple syrup for Dad", got on the trip, is a gift for Dad.
  const things = onTrip
    ? withWhom(typed)
    : typed.map((thing) => ({ ...thing, for: null }));
  for (const owner of owners) {
    for (const { name, quantity, for: whom } of things) {
      const same = known.find(
        (item) =>
          item.person_id === owner &&
          nameKey(item.name) === nameKey(name) &&
          (detailsOf(item).for ?? null) === whom,
      );
      if (!same) {
        const id = `${DRAFT}${owner ?? ""}:${nameKey(name)}:${whom ?? ""}`;
        const thing: PackingItem = {
          id,
          space_id: "",
          trip_id: tripId,
          name,
          category: guessCategory(name),
          person_id: owner,
          ...where,
          details: whom ? { for: whom } : {},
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
      if (gone.includes(same)) {
        result.back.push(same);
        result.changes.set(same.id, {
          ...same,
          ...(bag && where),
          quantity: more,
        });
      } else if (bag && same.bag_id !== bag.id) {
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

/** More than these are counted instead of named. */
const MOST_NAMED = 5;
const listing = new Intl.ListFormat("en", { type: "conjunction" });

/**
 * What was made of a line, so a slip of the dictation is seen right away:
 * "Wool socks ×3, Sweaters ×2 and Hairdryer".
 */
export function nameThings(
  things: Pick<PackingItem, "name" | "quantity">[],
): string {
  // A thing for each of two people is said once.
  const names = [...new Set(things.map(withAmount))];
  if (names.length <= MOST_NAMED) return listing.format(names);
  const shown = names.slice(0, MOST_NAMED - 1);
  return listing.format([...shown, `${names.length - shown.length} more`]);
}

/** "Wool socks ×4". */
export const withAmount = ({
  name,
  quantity,
}: Pick<PackingItem, "name" | "quantity">) =>
  quantity > 1 ? `${name} ×${quantity}` : name;
