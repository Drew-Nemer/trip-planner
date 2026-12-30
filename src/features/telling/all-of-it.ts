/**
 * "Everything", "the rest", "everything except my charger", "all that is in the
 * tote", "the suitcase is packed". What she leaves out must stay out: ticked
 * along with the others, it is the one thing that is missing on the trip.
 */
import { type HeadingKey, headingOf } from "@/features/packing/headings";
import { isKnownThing, nameKey } from "@/features/packing/words";
import type { PackingItem } from "@/lib/database.types";
import { bagCalled, thingsCalled, thingsLike, wordsOf } from "./called";
import type { Facts } from "./facts";

const HER_THINGS = "(?:(?:my|our|the) )?(?:things|stuff|clothes)";
const EVERYTHING = `(?:everything|all(?: of)?(?: (?:it|that|them|my (?:things|stuff|clothes)))?|my (?:things|stuff))`;
/** What is left over once the others have their bag. */
const REST = `(?:(?:everything|all) else|everything (?:that's |that is )?left(?: over)?|(?:all )?(?:of )?(?:the )?(?:rest|others)(?: of (?:it|them|${HER_THINGS}))?|(?:all )?(?:of )?(?:my|our|the) other (?:things|stuff))`;
/** "Everything", in whatever words, for the readers' own patterns. */
export const ALL_OF_IT = `(?:${REST}|${EVERYTHING})`;

/** After "but" come only things: "everything but the tote is full" has none. */
const FEW = "(?:(?:my|the|our) )?\\S+(?: \\S+)?";
const JUST_THINGS = `${FEW}(?:(?:,? and|,) ${FEW})*`;
/** What leaves something out. It is said after "everything", never alone. */
export const EXCEPT = `(?:,? (?:except(?:ing)?(?: for)?|besides|apart from|aside from|other than|minus|but not|but(?= ${JUST_THINGS}$)))`;

const WHOLE = new RegExp(
  `^(?:(${REST})|${EVERYTHING})(?: (?:that's |that is |which is )?in(?:side)? (?:my|the|our) (.+?))?(?:${EXCEPT} (.+))?$`,
  "i",
);
const BAG_BUT = new RegExp(`^(.+?)${EXCEPT} (.+)$`, "i");

/** "The wig because I'm wearing it" and "the wig in the tote" are the wig. */
const REASON =
  /(?:,? (?:because|since|so|as|cause|which|that|(?:i|we|they|it)(?:'\w+)? )| in(?:to|side)? (?:my|the|our) ).*$/i;
const FOR_NOW = /(?: (?:yet|still|so far|right now|for now|of course))+$/i;
const thingsOnly = (words: string) =>
  words
    .replace(/[.!?]+$/, "")
    .replace(REASON, "")
    .replace(FOR_NOW, "")
    .trim();

export type AllOfIt = {
  /** "Everything else": not what was spoken of before it. */
  isRest: boolean;
  /** What it is in, or goes in. */
  bag?: string;
  /** It is the bag that she spoke of, and not the things. */
  isBag?: true;
  /** What she leaves out, in her words. */
  but?: string;
};

/** Whether "things" are all of them, and what is said to stay out. */
export function allOfIt(things: string, into?: string): AllOfIt | null {
  const [is, rest, inside, but] = things.trim().match(WHOLE) ?? [];
  if (!is) return null;
  // "In the suitcase except my umbrella", taken for the name of a bag.
  const [, name, out] = into?.trim().match(BAG_BUT) ?? [];
  const bag = name ?? into ?? inside;
  const left = thingsOnly(but ?? out ?? "");
  return {
    isRest: Boolean(rest),
    ...(bag && { bag }),
    ...(left && { but: left }),
  };
}

const BUT_WHAT = new RegExp(`\\b${ALL_OF_IT}\\b.*?${EXCEPT} (.+)$`, "i");
const GOES_ON = new RegExp(`^[.,;]?${EXCEPT} ([^.;!?]+)`, "i");

/** What she leaves out, where a reader only kept "everything". */
export function leftOutIn(said: string, text: string): string | null {
  const words = said.replace(/[.!?]+$/, "");
  const [, own] = words.match(BUT_WHAT) ?? [];
  if (own) return thingsOnly(own) || null;
  const at = text.toLowerCase().indexOf(words.toLowerCase());
  const after = at < 0 ? "" : text.slice(at + words.length);
  const [, next] = after.match(GOES_ON) ?? [];
  return (next && thingsOnly(next)) || null;
}

/** Whether these words name nothing but what is left out. */
export function isAmong(what: string, but: string): boolean {
  const out = new Set(wordsOf(but));
  const words = wordsOf(what);
  return words.length > 0 && words.every((word) => out.has(word));
}

const GROUPS: [RegExp, HeadingKey[]][] = [
  [/^make-?up$/, ["makeup"]],
  [/^hair$/, ["hair"]],
  [/^skin(?:care)?$/, ["skin"]],
  [/^beauty$/, ["beauty", "makeup", "hair", "skin"]],
  [/^(?:toiletries|bathroom)$/, ["toiletries", "hair", "skin", "beauty"]],
  [/^shoes$/, ["shoes"]],
  [/^(?:clothes|clothing)$/, ["clothing"]],
  [/^(?:jewelry|accessories)$/, ["accessories"]],
  [/^(?:electronics|chargers)$/, ["electronics"]],
  [/^(?:meds|medicine|medication|health)$/, ["health"]],
];

/** "My makeup" and "the hair stuff" are all that stands under that heading. */
function groupCalled(name: string, things: PackingItem[]): PackingItem[] {
  const word = wordsOf(name)
    .filter((one) => !/^(?:stuff|things|products|items)$/.test(one))
    .join(" ");
  const [, keys] = GROUPS.find(([is]) => is.test(word)) ?? [];
  return things.filter((item) =>
    keys?.includes(headingOf(item.name, item.category).key),
  );
}

type Apart = {
  /** On the list, and to be left as they are. */
  ids: Set<string>;
  /** Real things that aren't on the list yet: they are still to be packed. */
  fresh: string[];
  /** Nobody can tell which things these are. */
  unclear: string[];
};

/** Which things she leaves out. Rather one too many than one too few. */
export function apartFrom(names: string[], { things }: Facts): Apart {
  const apart: Apart = { ids: new Set(), fresh: [], unclear: [] };
  for (const name of names) {
    const found = [
      ...thingsCalled(name, things, undefined),
      ...groupCalled(name, things),
    ];
    const items = found.length > 0 ? found : thingsLike(name, things);
    for (const { id } of items) apart.ids.add(id);
    if (items.length > 0) continue;
    (isKnownThing(name) ? apart.fresh : apart.unclear).push(name);
  }
  return apart;
}

const IS_A_BAG =
  /\b(?:bag|suitcase|case|luggage|trunk|carry[- ]?on|backpack|tote|cooler|duffel|purse|pouch|kit|roller)$/i;

/** "My bags are packed": that is everything, whichever bag it is in. */
const THE_BAGS = /^(?:all(?: of)? )?(?:my|the|our) bags?$/i;

/** "The suitcase is packed" is all that is in it, and no thing of that name. */
export function bagItself(
  things: string,
  into: string | undefined,
  { bags, things: list }: Facts,
): AllOfIt | null {
  const what = things.trim();
  if (THE_BAGS.test(what) && !into && bags.length !== 1) {
    return { isRest: false };
  }
  const bag = /,| and /i.test(what) ? null : bagCalled(what, bags);
  if (!bag || !(IS_A_BAG.test(what) || nameKey(what) === nameKey(bag.name))) {
    return null;
  }
  if (into && bagCalled(into, bags) !== bag) return null;
  return thingsCalled(what, list, undefined).length === 0
    ? { isRest: false, isBag: true, bag: bag.name }
    : null;
}
