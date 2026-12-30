import { EACH_PERSON } from "@/features/spaces/by-person";
import { goesTo } from "@/features/who-goes/who-goes";
import type { PackingItem, Person } from "@/lib/database.types";
import { amountFor, amountRuleFor, type TripLength } from "../amounts";
import { typedAs } from "../starters";
import { type Clue, cluesFor, GROUPS, type Group } from "./clues";
import { type Earlier, goesBy, type TripFacts } from "./facts";
import { filedUnder, isOneOf, plain } from "./match";
import { THINGS, type Thing } from "./things";

type Listed = Pick<PackingItem, "name" | "quantity" | "person_id">;

export type Suggestion = {
  name: string;
  quantity: number;
  /** "8 days, 9 pairs", "Down to 12°", or null when it speaks for itself. */
  why: string | null;
  group: Group;
  /** One is enough for everyone, such as toothpaste. */
  shared: boolean;
  /**
   * Set for a thing mostly women or mostly men pack, when nothing says that
   * this person does. It is only shown when someone asks to see everything.
   */
  often: "women" | "men" | null;
  /** Nice to have, and not what most people would miss. */
  isExtra: boolean;
  /** The line to add it with, as it would be typed: "9 Socks". */
  typed: string;
};

export type Asked = {
  facts: TripFacts;
  /** Everything on the trip's list, whichever bag it is in. */
  items: Listed[];
  people: Pick<Person, "id" | "sex">[];
  /** A person's id, `EACH_PERSON`, or null for things that are shared. */
  who: string | null;
  /** The kinds of bag coming along, as in `bags.ts`. */
  bags?: readonly string[];
  /** Names turned down for this trip. */
  turnedDown?: readonly string[];
  /**
   * Only these kinds of thing, for a small bag: a category such as
   * "toiletries", or one kind in it such as "beauty/hair-care".
   */
  keep?: readonly string[];
};

// What someone packs says more than what they are: a person who brings a
// dress is offered tights, whatever their profile says or leaves out.
const SIGNS = {
  women:
    /\b(?:bras?|bralette|panty ?hose|tights|makeup|mascara|lipstick|blouse|skirt|heels|purse|handbag|clutch|tampons?|dress(?:es)?(?! (?:shirt|shoe|sock|pant)))\b/i,
  men: /\b(?:boxers?|beard|aftershave|cologne|(?:swim )?trunks|(?<!hair )ties?|cufflinks)\b/i,
};

/** Flying with only these means nothing is checked. */
const IN_CABIN = ["carry_on", "backpack"];
const CHECKED = ["suitcase", "duffel", "garment"];
/** Then clothes for this many days have to do, with a wash on the way. */
const CARRY_ON_DAYS = 5;

/** Clothes are chosen look by look, so only these come back by themselves. */
const COMES_BACK = ["toiletries", "beauty", "health", "electronics"];
const MOST_USUAL = 8;

const isThing = ({ name, also = [], not = [] }: Thing, listed: string) =>
  isOneOf([name, ...also], listed) && !isOneOf(not, listed);
const countOf = (items: Listed[]) =>
  items.reduce((total, item) => total + item.quantity, 0);
const lowerFirst = (text: string) => text[0].toLowerCase() + text.slice(1);

type Offer = Thing & { clue: Clue | null };

const tookIt = (town: string | null): Clue => ({
  why: town ? `You took it to ${town}` : "You took it last time",
  group: "usual",
});

/** Things of her own that the app has no line for, from earlier trips. */
function usualThings(earlier: Earlier[]): Offer[] {
  // Her own words for an extra say more than ours: "Vitamin C serum".
  const known = (name: string) =>
    THINGS.some(
      (thing) => (thing.level < 3 || thing.when) && isThing(thing, name),
    );
  const byName = new Map<string, Earlier>();
  for (const item of earlier) {
    const { category, kind } = filedUnder(item.name);
    // A medicine by its name stays on the trip it was typed for.
    if (kind === "health/medication" || !COMES_BACK.includes(category)) {
      continue;
    }
    if (known(item.name) || byName.has(plain(item.name))) continue;
    byName.set(plain(item.name), item);
  }
  return [...byName.values()].slice(0, MOST_USUAL).map((item) => ({
    level: 1,
    name: item.name,
    clue: tookIt(item.town),
  }));
}

/** The reason in a few words, with the number when there is more than one. */
function reasonFor(
  thing: Offer,
  quantity: number,
  more: number,
  { days, washEvery }: TripLength,
): string | null {
  const trip = days === 1 ? "1 day" : `${days} days`;
  if (more > 0) return `${more} more for ${trip}`;
  const packsLight = thing.daily && washEvery && days > washEvery;
  const why = thing.clue?.why ?? (packsLight ? "Carry-on" : null);
  if (quantity === 1) return why;
  if (thing.pairs) {
    return why
      ? `${quantity} pairs, ${lowerFirst(why)}`
      : `${trip}, ${quantity} pairs`;
  }
  return why ? `${quantity}, ${lowerFirst(why)}` : `${quantity} for ${trip}`;
}

/**
 * What to offer someone for a trip, best first, with how many and why. What
 * is on the list, under this name or another, is left out, and so is what was
 * turned down. It only offers: nothing is added by itself.
 */
export function suggest({
  facts: trip,
  items,
  people,
  who,
  bags = [],
  turnedDown = [],
  keep,
}: Asked): Suggestion[] {
  // With one person, a thing that belongs to nobody is that person's own.
  const alone = people.length <= 1;
  const owners = who === EACH_PERSON ? people.map((one) => one.id) : [who];
  const belongs = (personId: string | null, owner: string | null) =>
    alone || personId === null || personId === owner;
  const isOwn = (personId: string | null) =>
    owners.some((owner) => belongs(personId, owner));

  // Nobody needs goggles for the skiing they stay away from.
  const facts = {
    ...trip,
    plans: trip.plans.filter(
      ({ goers }) =>
        alone || who === null || owners.some((owner) => goesTo(goers, owner)),
    ),
  };

  const own = items.filter((item) => isOwn(item.person_id));
  const earlier = facts.earlier.filter((item) => isOwn(item.person_id));
  const carryOnOnly =
    goesBy(facts.plans, "plane") &&
    bags.some((kind) => IN_CABIN.includes(kind)) &&
    !bags.some((kind) => CHECKED.includes(kind));
  const length: TripLength = {
    days: facts.days,
    washEvery: carryOnOnly ? CARRY_ON_DAYS : null,
  };
  const clues = cluesFor(facts, {
    carryOnOnly,
    names: own.map((item) => item.name),
    styling: facts.styling
      .filter((look) => isOwn(look.personId))
      .map((look) => look.text),
  });

  const sex = (alone ? people[0] : people.find((one) => one.id === who))?.sex;
  const does = (which: "women" | "men") =>
    who !== EACH_PERSON &&
    (sex === (which === "women" ? "female" : "male") ||
      [...own, ...earlier].some((item) => SIGNS[which].test(item.name)));
  const packs = { women: does("women"), men: does("men") };
  const unlikely = ({ often }: Thing) =>
    often !== undefined && !packs[often] && (packs.women || packs.men);

  const offers: Offer[] = THINGS.flatMap((thing) => {
    const clue = thing.when?.(clues) ?? null;
    if (thing.when && !clue) return [];
    const before =
      thing.level > 1 && earlier.find((item) => isThing(thing, item.name));
    if (!before) return unlikely(thing) ? [] : { ...thing, clue };
    // Whoever packed it before is likely to want it again.
    const level = thing.level === 3 ? 2 : 1;
    return {
      ...thing,
      level,
      often: undefined,
      clue: clue ?? tookIt(before.town),
    };
  });
  offers.push(...usualThings(earlier));
  const often = ({ often }: Offer) => (often && !packs[often] ? often : null);
  const rank = ({ clue }: Offer) => GROUPS.indexOf(clue?.group ?? "everyday");
  // Last come the things that may not be for this person at all.
  offers.sort(
    (a, b) =>
      Number(often(a) !== null) - Number(often(b) !== null) ||
      a.level - b.level ||
      rank(a) - rank(b),
  );

  const down = new Set(turnedDown.map(plain));
  const taken: string[] = [];
  const suggestions: Suggestion[] = [];
  for (const thing of offers) {
    if (who === null && !alone && !thing.shared) continue;
    if (down.has(plain(thing.name))) continue;
    if (thing.bag && bags.includes(thing.bag)) continue;
    const { category, kind } = filedUnder(thing.name);
    if (keep && !keep.includes(category) && !keep.includes(kind)) continue;
    // What is offered first stands for its kind: after ski gloves, no gloves.
    if (taken.some((name) => isThing(thing, name))) continue;

    const amount = howMany(thing, { length, items, own, owners, belongs, who });
    if (!amount) continue;
    const { name = thing.name } = amount;
    if (down.has(plain(name))) continue;
    taken.push(thing.name);
    suggestions.push({
      name,
      quantity: amount.quantity,
      why: reasonFor(thing, amount.quantity, amount.more, length),
      group: thing.clue?.group ?? "everyday",
      shared: thing.shared ?? false,
      often: often(thing),
      isExtra: thing.level === 3,
      typed: typedAs([{ name, quantity: amount.quantity }]),
    });
  }
  return suggestions;
}

/**
 * How many to offer, or null when it is covered. `more` tops up a number, of
 * what is on the list under `name`.
 */
function howMany(
  thing: Offer,
  list: Pick<Asked, "items" | "who"> & {
    length: TripLength;
    own: Listed[];
    owners: (string | null)[];
    belongs: (personId: string | null, owner: string | null) => boolean;
  },
): { quantity: number; more: number; name?: string } | null {
  const rule = thing.amount ?? amountRuleFor(thing.name);
  const needed = rule ? amountFor(rule, list.length) : 1;
  const there = (thing.shared ? list.items : list.own).filter(
    (item) =>
      isThing(thing, item.name) ||
      thing.kinds?.includes(filedUnder(item.name).kind),
  );
  const someoneIsWithout =
    !thing.shared &&
    list.owners.some(
      (owner) => !there.some((item) => list.belongs(item.person_id, owner)),
    );
  if (there.length === 0 || someoneIsWithout) {
    const { less } = thing;
    const alike = less
      ? countOf(list.own.filter((item) => isOneOf(less, item.name)))
      : 0;
    return {
      quantity: Math.max(Math.min(2, needed), needed - alike),
      more: 0,
    };
  }
  const have = countOf(there);
  // Half of them may be the plan, with a wash on the way. One pair is not.
  if (!thing.daily || list.owners.length > 1 || have * 2 >= needed) return null;
  const more = needed - have;
  // Two dresses leave fewer T-shirts to pack, but they are not T-shirts.
  const alike = there.filter((item) => isThing(thing, item.name));
  // Typing the same name again tops it up to the number typed. More socks are
  // more of the wool socks on the list, but nobody packs one blouse five times.
  const [same] = alike
    .filter(
      (item) =>
        item.person_id === list.who &&
        (thing.pairs || plain(item.name) === plain(thing.name)),
    )
    .sort((a, b) => b.quantity - a.quantity);
  return {
    quantity: more + (same?.quantity ?? 0),
    more: alike.length > 0 ? more : 0,
    name: same?.name,
  };
}
