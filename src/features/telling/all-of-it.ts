/**
 * "Everything", "the rest", "everything except my charger", "all that is in the
 * tote", "the suitcase is packed". What she leaves out must stay out: ticked
 * along with the others, it is the one thing that is missing on the trip.
 */
import { type HeadingKey, headingOf } from "@/features/packing/headings";
import { isKnownThing, nameKey } from "@/features/packing/words";
import type { PackingItem } from "@/lib/database.types";
import { bagCalled, thingsCalled, thingsLike, wordsOf } from "./called";
import type { Beside, Facts } from "./facts";
import type { Meaning, Meant } from "./meant";
import { FOR_LATER } from "./not-packed";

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
  /(?:,? (?:because|since|so|as|cause|which|that|i|we|they|it)(?:'\w+)? | in(?:to|side)? (?:my|the|our) ).*$/i;
const FOR_NOW = /(?: (?:yet|still|so far|right now|for now|of course))+$/i;
/** "The wig for the morning": when she needs it, and not what it is called. */
const NEEDED_LATER = new RegExp(`${FOR_LATER}$`, "i");
export const thingsOnly = (words: string) =>
  words
    .replace(/[.!?]+$/, "")
    .replace(REASON, "")
    .replace(FOR_NOW, "")
    .replace(NEEDED_LATER, "")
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

const IS_A_BAG =
  /\b(?:bag|suitcase|case|luggage|trunk|carry[- ]?on|backpack|tote|cooler|duffel|purse|pouch|kit|roller)$/i;

const BUT_WHAT = new RegExp(`\\b${ALL_OF_IT}\\b.*?${EXCEPT} (.+)$`, "i");
const GOES_ON = new RegExp(`^[.,;]?${EXCEPT} ([^.;!?]+)`, "i");

const ONLY_THINGS = new RegExp(`^${JUST_THINGS}$`, "i");
/** All of it, in a plain bag, and what stays out is a thing or a few. */
export function isPlainlyAll(things: string, into?: string): boolean {
  const all = allOfIt(things, into);
  return (
    all !== null &&
    (!all.but || ONLY_THINGS.test(all.but)) &&
    (!all.bag || IS_A_BAG.test(all.bag))
  );
}

/** Whether one of the things she told is about all of them. */
export const isAllOfIt = ({ may }: Meant) =>
  may.some(
    (one) =>
      (one.do === "pack" || one.do === "unpack") &&
      allOfIt(one.things, one.do === "pack" ? one.bag : undefined) !== null,
  );

const AND_ALL = new RegExp(`^(.+?)(?:,? and|,) (${ALL_OF_IT})$`, "i");
/** "My boots and everything else": the boots, and then the others. */
export const andAllOfIt = (things: string) =>
  things.trim().match(AND_ALL)?.slice(1) ?? null;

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

/** "All packed", taken for the name of a thing. */
const NO_THING =
  /^(?:(?:i'm|i am|we're|we are) )?(?:all )?(?:packed|packing|it all|all)$/i;

const isWithin = (part: string, words: string) =>
  words.toLowerCase().includes(part.toLowerCase());
/**
 * "The scarf isn't packed yet, but everything else is", where the model only
 * kept the scarf: the rules' own reading of the rest is put beside it.
 */
export function withAllOfIt(read: Meant[], byRules: Meant[]): Meant[] {
  const isThing = (one: Meaning) =>
    one.do !== "pack" || !NO_THING.test(one.things.trim());
  const real = read.map((one) => ({ ...one, may: one.may.filter(isThing) }));
  if (real.some(isAllOfIt)) return real;
  const whole = byRules.find(
    ({ may: [one, other] }) =>
      one?.do === "pack" && !other && isPlainlyAll(one.things, one.bag),
  );
  const [all] = whole?.may ?? [];
  if (!whole || all?.do !== "pack") return real;
  const but = allOfIt(all.things, all.bag)?.but ?? "";
  // What stays out is said there, and is no row of its own.
  const others = real.filter(
    ({ said, may }, at) =>
      !(may.length === 0 && read[at].may.length > 0) &&
      !(may.length === 0 && isWithin(said, whole.said)) &&
      !may.some((one) => "things" in one && isAmong(one.things ?? "", but)),
  );
  return [whole, ...others];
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

const keysOf = (text: string) => wordsOf(text).map(nameKey);

/**
 * The things on the list that are named somewhere in these words: "only my snow
 * boots are still wet". "Boots" alone are all of the boots.
 */
export function thingsNamedIn(words: string, things: PackingItem[]) {
  const said = new Set(keysOf(words));
  const isFull = ({ keys }: { keys: string[] }) =>
    keys.every((key) => said.has(key));
  const named = things
    .map((item) => ({ item, keys: keysOf(item.name) }))
    .filter(({ keys }) => said.has(keys.at(-1) ?? ""))
    // "The toiletry bag is packed" doesn't speak of the makeup bag.
    .filter((one) => isFull(one) || !IS_A_BAG.test(one.item.name));
  return named
    .filter(
      (one) =>
        isFull(one) ||
        !named.some(
          (other) => isFull(other) && other.keys.at(-1) === one.keys.at(-1),
        ),
    )
    .map(({ item }) => item);
}

/** "Only the scarf is still wet", "leave the scarf out": a second thought. */
const SECOND_THOUGHT =
  /\b(?:only|just(?! (?:packed|put|finished))|leav(?:e|ing)|keep(?:ing)?|wear(?:ing)?|carry(?:ing)?(?![- ]on)|still|not|(?:is|are|was|were|has|have|did)n['’]?t|except|but|until|need|missing|lost|forgot|looking for|don['’]?t know|can(?:['’]?t|not)(?! wait))\b/i;
/** What they wear or carry has its own place, and isn't missing. */
const isNotIn = (words: string) =>
  SECOND_THOUGHT.test(words.replace(LEAVES_AT, " ")) &&
  !/\b(?:wear|carry)(?:ing)?\b/i.test(words);
/** "We leave at eight with the kite" leaves nothing out. */
const LEAVES_AT = /\bleav(?:e|ing) (?:at|by|around|for|on|after|before)\b/gi;
export const isLeftOut = (words: string, { things }: Facts) =>
  SECOND_THOUGHT.test(words) && thingsNamedIn(words, things).length > 0;
/**
 * "Everything is packed, only the scarf is still wet", where a reader ticks the
 * scarf as well: what was said of it says that it isn't.
 */
export const isTakenOut = (things: string, said: string) =>
  said
    .split(/[.,;!?]+\s+|\s+(?=but\b)/i)
    .some(
      (part) =>
        SECOND_THOUGHT.test(part) &&
        !AFTER_ALL.test(part) &&
        isAmong(things.replace(/^(?:the|my|our)\s+/i, ""), part),
    );
const HALF_READ = new RegExp(`^${ALL_OF_IT}\\b.*${SECOND_THOUGHT.source}`, "i");
/** "Everything but the scarf and the boots are wet": who knows what stays out? */
export const isAllUnclear = (things: string) => HALF_READ.test(things.trim());
const AFTER_ALL = new RegExp(`^.*?\\b${ALL_OF_IT}\\b`, "i");

/**
 * What the rest of the breath says of "everything". Whatever is named there is
 * not part of it: "everything is packed, I just need to add my charger". Words
 * that take something back, and name nothing on the list, make it unclear.
 */
export function namedBeside(
  { said, beside }: { said: string; beside: Beside[] },
  { bag = "", but }: AllOfIt,
  { things }: Facts,
): { items: PackingItem[]; out: PackingItem[]; unclear?: string } {
  const own = said.replace(bag, " ").replace(AFTER_ALL, " ");
  const parts = but ? beside : [...beside, { words: own, isRead: false }];
  const all = parts.map((part) => ({
    ...part,
    items: thingsNamedIn(part.words, things),
  }));
  const vague = all.find(
    ({ words, isRead, items }) =>
      !isRead && items.length === 0 && SECOND_THOUGHT.test(words),
  );
  return {
    items: all.flatMap(({ items }) => items),
    out: all.flatMap(({ words, items }) => (isNotIn(words) ? items : [])),
    ...(vague && { unclear: vague.words.trim() }),
  };
}

/**
 * "Mark everything packed, but I can't find my scarf", where the model stopped
 * after the first half: a thing on the list that nobody spoke of again.
 */
export function withWhatIsNamed(
  read: Meant[],
  text: string,
  things: PackingItem[],
): Meant[] {
  if (!read.some(isAllOfIt)) return read;
  const heard = read
    .flatMap(({ said, may }) => [said, ...may.flatMap(Object.values)])
    .join(" ");
  const known = thingsNamedIn(heard, things);
  const isNew = (item: PackingItem) => !known.includes(item);
  const lost = text
    .replace(/[’‘]/g, "'")
    .split(/[.,;!?\n]+(?:\s+|$)|\s+(?=(?:and|but)\b)/i)
    .filter((part) => thingsNamedIn(part, things).some(isNew))
    .map((part) => part.replace(/^(?:and|but)\s+/i, ""));
  return [...read, ...lost.map((said): Meant => ({ said, may: [] }))];
}

/** "Leave the scarf out", said of "everything": it stays where it is. */
export const STAYS_OUT =
  /^(?!.*\b(?:home|house|behind)\b).*(?:\b(?:leav(?:e|ing)|keep(?:ing)?) .+ out\b|\bnot (?:the|my|our|that|those) \w|\bstays? out\b)/i;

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
