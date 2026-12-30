import type { PackingCategory, PackingItem } from "@/lib/database.types";
import {
  type BagKind,
  type BagOnTrip,
  goesInBag,
  isOrganizer,
  readKind,
  withInside,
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

/** How well a small bag suits a thing, 0 being the best, and -1 not at all. */
function suits(bag: Pick<BagOnTrip, "kind">, name: string): number {
  const kind = readKind(bag.kind);
  const category = guessCategory(name);
  return HOLDS.findIndex(
    ([one, holds]) => one === kind && holds(name, category),
  );
}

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
  const owner = who ?? open?.person_id ?? null;
  const [best] = bags
    .flatMap((bag) => {
      const at = suits(bag, name);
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

/**
 * Whether a bag is done: something is meant for it, all of that is in, and
 * nothing without a bag could still go in it. While things are given a bag one
 * by one as they are packed, all of it is in after every one of them.
 */
export function isDone(
  bag: BagOnTrip,
  items: PackingItem[],
  bags: BagOnTrip[],
): boolean {
  const within = withInside(bags, bag.id);
  const mine = items.filter((item) => within.has(item.bag_id ?? ""));
  return (
    mine.length > 0 &&
    mine.every((item) => item.packed) &&
    waitsFor(bag, items, bags).length === 0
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

/** Another person's bag is only used when someone says so. */
const mayUse = (bag: Place, { person_id }: Named) =>
  !bag.person_id || !person_id || bag.person_id === person_id;

/**
 * Where a thing in no bag goes when it is ticked, if that is clear: the one bag
 * it can be in, or the small one made for it. Otherwise she is asked.
 */
export function sureBagFor<Some extends Place>(
  item: Named,
  bags: Some[],
): Some | null {
  const [bag, ...others] = bags.filter(
    (one) => !goesInBag(one) && mayUse(one, item),
  );
  const only = bag && others.length === 0 ? bag : null;
  return guessBag(item.name, only, bags, item.person_id);
}

/** Not everything goes in one bag: a passport is kept at hand, a sweater isn't. */
export type Closeness = "at-hand" | "packed-away";
const AT_HAND: readonly PackingCategory[] = [
  "documents",
  "health",
  "electronics",
];
/** Electronics that don't fit in a purse. */
const TOO_LONG = /\b(tripods?|selfie ?-?sticks?|stands?|lights?|speakers?)\b/i;
/** Too big for one bag and too dear for the other, so always asked about. */
const ON_ITS_OWN = /\b(laptop|computer|chromebook|macbook( (air|pro))?)$/i;

/**
 * Which answer to "Which bag?" holds for a thing, once it was given. Null for
 * the few things that are asked about each time.
 */
export function closenessOf({
  name,
  category,
}: Pick<PackingItem, "name" | "category">): Closeness | null {
  if (ON_ITS_OWN.test(name)) return null;
  return AT_HAND.includes(category) && !TOO_LONG.test(name)
    ? "at-hand"
    : "packed-away";
}

/**
 * The bags to choose from for these: the big ones that belong to them or to
 * everyone, and the small ones made for them. Without any, every bag there is.
 */
export function bagsToAsk<Some extends Place>(
  items: Named[],
  bags: Some[],
): Some[] {
  const some = bags.filter((bag) =>
    items.some(
      (item) =>
        mayUse(bag, item) && (!goesInBag(bag) || suits(bag, item.name) >= 0),
    ),
  );
  return some.length > 0 ? some : bags;
}
