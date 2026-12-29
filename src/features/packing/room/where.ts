import type { PackingCategory, PackingItem } from "@/lib/database.types";
import {
  type BagKind,
  type BagOnTrip,
  goesInBag,
  isOrganizer,
  readKind,
} from "../bags";
import { guessCategory } from "../categories";
import { inNoBag } from "../group";
import type { QuickItem } from "../quick-add";
import { typedAs } from "../starters";
import { kindOf, nameKey } from "../words";

const WASHING: readonly PackingCategory[] = ["toiletries", "beauty", "health"];

/** What is suggested for a small bag, by what it is made for; see `suggest`. */
export const MADE_FOR: Partial<Record<BagKind, readonly string[]>> = {
  toiletry: WASHING,
  zip_bag: WASHING,
  shoe_bag: ["shoes"],
  jewelry: ["jewelry"],
  cube: ["clothing"],
  pouch: ["electronics", "documents"],
  garment: ["clothing", "shoes", "accessories"],
};

/** What is worn to dress up. */
const DRESSED_UP =
  /\b(suits?|suit jacket|tux(edo)?s?|gowns?|blazers?|(sport|dinner) (coat|jacket)s?|sportcoats?|dress (shirt|shoe)s?|(cocktail|evening|formal|bridesmaid|wedding) (dress|wear|jacket)(es)?|neck ?ties?|bow ?ties?|ties?|cummerbunds?|pocket squares?|cufflinks?)\b/i;
/** "Swim suit", "zip ties", "dressing gown". */
const NOT_THAT =
  /\b(swim|swimming|bathing|ski|snow|wet|rain|track|sweat|jump|play|cat|body) suits?\b|\b(zip|hair|cable) ties?\b|\btie[- ]?dye|\b(dressing|night|hospital) gown/i;

/** What a small bag or a garment bag is made for, the best one for it first. */
const HOLDS: [BagKind, (name: string, category: PackingCategory) => boolean][] =
  [
    ["toiletry", (_, category) => WASHING.includes(category)],
    ["zip_bag", (_, category) => WASHING.includes(category)],
    ["shoe_bag", (_, category) => category === "shoes"],
    [
      "jewelry",
      (name, category) =>
        category === "accessories" &&
        kindOf(name, "accessories")?.key === "jewelry",
    ],
    ["garment", (name) => DRESSED_UP.test(name) && !NOT_THAT.test(name)],
  ];

type Place = Pick<BagOnTrip, "id" | "kind" | "person_id" | "inside">;

/**
 * The bag a thing most likely goes in, so that a toothbrush finds its way by
 * itself: a small bag made for that kind of thing, else the bag that is open,
 * else none. One in the open bag comes first, then someone's own before a
 * shared one, and another person's is never meant.
 */
export function guessBag<Some extends Place>(
  name: string,
  open: Some | null,
  bags: Some[],
  who: string | null,
) {
  // In a small bag, what is typed is for that bag, whatever it is.
  if (open && goesInBag(open)) return open;
  const category = guessCategory(name);
  const owner = who ?? open?.person_id ?? null;
  const [best] = bags
    .flatMap((bag) => {
      const kind = readKind(bag.kind);
      const at = HOLDS.findIndex(
        ([one, holds]) => one === kind && holds(name, category),
      );
      const isTheirs = bag.person_id === null || bag.person_id === owner;
      // One that lies in another suitcase than the open one stays out of it.
      const isElsewhere = open && bag.inside && bag.inside !== open.id;
      return at >= 0 && isTheirs && !isElsewhere ? { bag, at } : [];
    })
    .sort(
      (a, b) =>
        Number(b.bag.inside === open?.id) - Number(a.bag.inside === open?.id) ||
        a.at - b.at ||
        Number(b.bag.person_id !== null) - Number(a.bag.person_id !== null),
    );
  return best?.bag ?? open;
}

/**
 * What is in no bag and could go in this one, so its bag still has to be
 * chosen. It is there when it is ticked, too: something can be ready before
 * anyone knows what to put it in.
 */
export function waitsFor(
  bag: BagOnTrip,
  items: PackingItem[],
  bags: BagOnTrip[],
): PackingItem[] {
  const guess = guessIn(bag, bags);
  return inNoBag(items, bags).filter((item) =>
    // A small bag only asks for what such a bag is for.
    isOrganizer(bag)
      ? guess(item)?.id === bag.id
      : !bag.person_id || !item.person_id || item.person_id === bag.person_id,
  );
}

type Named = Pick<PackingItem, "name" | "person_id">;

/** The bag a thing is most likely for, seen from an open one, if any is. */
function guessIn(bag: BagOnTrip, bags: BagOnTrip[]) {
  const around = bags.find((one) => one.id === bag.inside) ?? null;
  const open = isOrganizer(bag) ? around : bag;
  return ({ name, person_id }: Named) =>
    guessBag(name, open, bags, person_id ?? bag.person_id);
}

/** Where a thing without a bag goes from an open one. */
export function placeIn(bag: BagOnTrip, bags: BagOnTrip[]) {
  const guess = guessIn(bag, bags);
  return (item: Named) => guess(item) ?? bag;
}

/**
 * The bag a thing is in already, when it is typed once more to make it two.
 * It is only moved for a bag that was opened or picked, never by a guess.
 */
export function staysIn<Some extends Place>(
  name: string,
  open: Some | null,
  bags: Some[],
  items: Pick<PackingItem, "name" | "person_id" | "bag_id">[],
  who: string | null,
): Some | undefined {
  const same = items.find(
    (item) =>
      item.bag_id !== null &&
      item.person_id === who &&
      nameKey(item.name) === nameKey(name) &&
      (!open || item.bag_id === open.id),
  );
  return same && bags.find((one) => one.id === same.bag_id);
}

/** The things of one line by the bag each goes in, ready to be saved. */
export function byPlace<Some extends { id: string }>(
  things: QuickItem[],
  placeFor: (name: string) => Some | null,
): { bag: Some | null; things: QuickItem[] }[] {
  const parts = new Map<Some | null, QuickItem[]>();
  for (const one of things) {
    const bag = placeFor(one.name);
    parts.set(bag, [...(parts.get(bag) ?? []), one]);
  }
  return [...parts].map(([bag, some]) => ({ bag, things: some }));
}
/** What `addThings` is told to put where. */
export const toSave = (parts: ReturnType<typeof byPlace>) =>
  parts.map(({ bag, things }) => ({
    bagId: bag?.id ?? null,
    things: typedAs(things),
  }));

/**
 * Where a thing in no bag goes when it is ticked: in the one bag it can be in,
 * so it is found there again. With more to choose from it stays where it is.
 */
export function onlyBagFor<Some extends Place>(
  { name, person_id }: Pick<PackingItem, "name" | "person_id">,
  bags: Some[],
): Some | null {
  const [bag, ...others] = bags.filter(
    (one) =>
      !goesInBag(one) &&
      (!one.person_id || !person_id || one.person_id === person_id),
  );
  return bag && others.length === 0
    ? guessBag(name, bag, bags, person_id)
    : null;
}
