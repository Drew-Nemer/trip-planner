import { brandEnding } from "@/features/outfits/croquis/brands";
import {
  fileItem,
  isDescribedName,
  isKnownName,
  isKnownThing,
  isLook,
} from "./words";

/** "two scarves" means two. */
export const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  eleven: 11,
  twelve: 12,
};
const WORDED = Object.keys(NUMBER_WORDS).join("|");

/** In front of a thing, and no part of its name. Except for these brands. */
export const ARTICLE =
  /^(?:an?|my|our|some|the(?!\s+(?:north face|ordinary|row)\b))\s+(?=\S)/i;

/** What people say on the way to the thing itself. */
const FILLER =
  /^(?:um+|uh+|er+|oh|ok(?:ay)?|so|also|and|then|maybe|probably|let['’]s see|please|(?:oh )?(?:no,? )?wait|actually|i mean(?:t)?|scratch that|like(?=\s+(?:an?|my|some|\d|one|two|three|four|five|six)\b))[\s,]+(?=\S)/i;
const TALK =
  "need|needs|want|wanna|have|had|got|gotta|going|gonna|would|will|should|must|might|could|can|also|still|really|just|definitely|probably|am|are|like|think|to|be|i|we|bring|bringing|pack|packing|take|taking|add|get|grab|buy|wear|wearing";
const OPENERS = [
  // "I need to bring", "we're going to want", "I'll take".
  new RegExp(`^(?:i|we)(?:['’](?:ll|m|d|ve|re))?(?:\\s+(?:${TALK}))+\\s+`, "i"),
  /^(?:i|we)['’](?:ll|m|d|ve|re)\s+/i,
  /^(?:please\s+)?(?:don['’]t|do not) forget\s+(?:about\s+)?(?:to\s+(?:bring|pack|take|add)\s+)?/i,
  /^(?:remember|make sure)\s+(?:(?:that\s+)?(?:i|we)\s+(?:have|bring|pack|take)|to\s+(?:have|bring|pack|take|add))\s+/i,
  /^(?:let['’]s|let us)\s+(?:bring|pack|take|add)\s+/i,
  /^(?:can|could|would|will)\s+(?:you|we)\s+(?:please\s+)?(?:bring|pack|take|add|include)\s+/i,
  /^(?:to\s+)?(?:bring|add)\s+/i,
  /^(?:to\s+)?(?:throw|toss|put|stick|stuff|slip)\s+in\s+(?=\S)/i,
  // Not a "pack of gum" or "take-out".
  /^(?:to\s+)?(?:pack|packing|take|taking|get|grab|buy|include|list|bringing|gotta (?:have|bring|pack|take))\s+(?=(?:an?|my|our|some|the|\d+)\s|(?:one|two|three|four|five|six)\s)/i,
  /^remember\s+(?=(?:an?|my|our|some|the)\s)/i,
  /^(?:remind me to|let me|lets)\s+(?:bring|pack|take|add)\s+/i,
];
/** "Pack boots" is boots. "Pack light" is no thing, and stays as it is. */
const PACK_IT = /^(?:to\s+)?(?:pack|take|bring)\s+(\S.*)$/i;
/** "Sam needs his ski gloves" and "she needs her boots". */
const NEEDS =
  /^(\p{L}[\p{L}'’-]*)\s+(?:also\s+)?(?:needs|wants)\s+(?:to\s+(?:bring|pack|take)\s+)?(?:his|hers?|their|an?|some)\s+(?=\S)/iu;
const SOMEONE = /^(?:he|she|it|who|that|everyone|everybody|someone|somebody)$/i;
const CLOSERS =
  /[\s,]+(?:too|as well|also|please|thanks|thank you|i think|i guess|for sure|(?:and )?that['’]?s (?:it|all|everything|about it)(?: for now)?)[.!]?$/i;

/** "I also need my boots, please" is about "my boots". */
export function withoutTalk(said: string): string {
  let text = said.trim();
  for (let before = ""; before !== text; ) {
    before = text;
    text = text.replace(FILLER, "").replace(CLOSERS, "");
    for (const opener of OPENERS) text = text.replace(opener, "");
    text = text.replace(PACK_IT, (said, thing: string) =>
      isDescribedName(thing) ? thing : said,
    );
  }
  return text.replace(NEEDS, (_, whose: string) =>
    SOMEONE.test(whose) ? "" : `${whose}'s `,
  );
}

/** After one of these the next word still belongs to the same thing. */
const GOES_ON =
  /^(?:for|with|without|of|in|on|to|from|at|by|and|or|&|\+|the|an?|my|our|some|all|both|than|like|under|over|about|per|no|not|only|just|every|each|any|another|size|spf|type|vitamin|number|level|x|×)$/i;
/** "Tylenol 200 mg", "wine 2 bottles": the number is about what came before. */
const MEASURES =
  /^(?:mg|ml|l|oz|ounces?|inch(?:es)?|cm|packs?|bottles?|boxes|bags?|tablets?|pills?|days?|nights?|years?|pieces?)$/i;
/** Known by themselves, and in front of another word they only describe it. */
export const DESCRIBES =
  /^(?:ski|snowboard|allergy|prescription|motion sickness|nausea|long sleeve|short sleeve|thermal|workout|(?:travel|full|sample)[ -]sized?)$/i;
/** Lies beside a thing it belongs to: "glasses case", "AirPods charger". */
export const BELONGS =
  /^(?:cases?|bags?|box(?:es)?|holders?|organizers?|pouch(?:es)?|cleaners?|straps?|clips?|kits?|sets?|racks?|hangers?|liners?|polish|spray|wash|wipes?|chargers?|cables?|adapters?|batter(?:y|ies)|solution|jackets?|cloths?)$/i;
const ABOUT = /\s(?:for|with|from|in|of)\s/i;
/** "Two pairs of socks" and "two of my dresses", after the number. */
export const PAIRS = /^(?:pairs?\s+(?:of\s+)?|of\s+)(?=\S)/i;
const AMOUNT = new RegExp(`^(?:${WORDED}|\\d{1,2})\\s+(?=\\S)`, "i");
const COUNT = new RegExp(`^(?:${WORDED}|\\d{1,2}[x×]?)$`, "i");

/**
 * Two words for one piece of clothing: "sweater dress", "puffer coat". Each of
 * them is a thing by itself, so in a row they would be taken for two.
 */
const ONE_PIECE = new RegExp(
  `^(?:${[
    "(?:turtleneck|mock neck|crew ?neck|v-neck|halter|corset|bustier|bandeau|tank|cami|tube|bra|bikini|swim|pajama|pj|workout|thermal|fleece|flannel|leggings?|henley|polo) (?:sweater|top|shirt|tee|bodysuit|dress|pants|shorts|leggings|bottoms|jacket|vest|set|sweatshirt|hoodie|robe|socks|pullover|romper|jumpsuit)",
    "(?:sweater|shirt|t-shirt|tee|blazer|hoodie|sweatshirt|jersey|slip|wrap|bodycon|tunic|button-?down|polo) dress(?:es)?",
    "(?:puffer|bomber|trench|fleece|rain|ski|snow|jean|suit|anorak|parka|dress|flannel|blazer) (?:jacket|coat|vest|suit|pants|shirt|boots|gloves|socks)",
    "(?:platform|wedge|mule|clog|sock|slipper|sneaker|loafer|high[- ]top|slingback|stiletto|thong|flip flop|slide)s? (?:heel|boot|sandal|sneaker|pump|bootie|slipper|shoe|flat)s?",
    "(?:sweater|suit|sweat|knit) (?:vest|pants|set|tights|leggings|skirt|shorts)",
    "(?:skirt|pants?|shorts?|lingerie|bra|jewelry|earring) (?:set|suit)s?",
    "(?:boot|slipper|dress|trouser) socks?",
    "jeans? (?:jacket|shirt|vest|shorts|skirt|dress)",
    "piece (?:bikini|swimsuit|suit|set|outfit|dress)",
    "tie (?:dress|top|blouse|shirt|front)",
    "cable knit",
    // "Knee high" are stockings by themselves.
    "high (?:sock|stocking|boot)",
    "thermal base",
    "(?:phone|laptop|watch|camera|ipad|tablet) (?:charging|charger|battery|cable|cord|case)",
  ].join("|")})s?$`,
  "i",
);

/** The brand a stretch ends in, as the kind of thing it stands for. */
const kindSaid = (words: string[]) => {
  const { category, kind } = fileItem(say(words));
  return `${category}/${kind}`;
};

/**
 * Whether what follows is still about the same thing: "ski" jacket, "sweater"
 * dress, "Skims" bodysuit, "Nike" Air Force 1s and "Ugg" slippers. But jeans
 * after "Uggs" are something else.
 */
function goesOn(name: string[], rest: string[]): boolean {
  if (rest.length === 0) return false;
  if (DESCRIBES.test(say(name))) return true;
  if (ONE_PIECE.test(`${name.at(-1)} ${rest[0]}`)) return true;
  if (LONG_UNDERWEAR.test(say(name)) && ITS_PIECE.test(rest[0])) return true;
  const brand = brandEnding(say(name));
  if (!brand) return false;
  if (!brand.means) return true;
  const isSameKind = kindSaid(name) === kindSaid([rest[0]]);
  return brand.isThing || brandEnding(rest[0]) ? isSameKind : true;
}

/** "Long underwear top", in two pieces. */
const LONG_UNDERWEAR = /\blong (?:underwear|johns)$/i;
const ITS_PIECE = /^(?:tops?|bottoms?|shirts?|pants|leggings|sets?)$/i;

const say = (words: string[]) => words.join(" ");
/** What there is on this stretch, without its number and "my". */
const bare = (words: string[]) =>
  withoutTalk(say(words))
    .replace(ARTICLE, "")
    .replace(AMOUNT, "")
    .replace(PAIRS, "")
    .replace(ARTICLE, "");
const isThing = (words: string[]) => isKnownThing(bare(words));

/** What clothes are for: "red dress for New Year's Eve", and then something new. */
const OCCASION =
  /^(\S.*?) for (?:the |my )?(?:new year(?:['’]?s)?(?: eve| day)?|christmas(?: eve| day)?|(?:friday|saturday|sunday)(?: night)?|(?:dinner|lunch|brunch|breakfast|cocktails|drinks)(?: party)?|party|wedding|church|work|gym|beach|pool|spa|snow|rain|cold|slopes|skiing|snowboarding|snowmobiling|tubing|sledding|skating|hiking|walking|dancing|photos|pictures|sleeping|lounging|bed|bus|train|plane|flight|car|ride|going out|night out|date night)$/i;

/** Whether an occasion ends here, and what follows is a thing by itself. */
function afterOccasion(left: string[], right: string[]): boolean {
  const [, what] = OCCASION.exec(say(left)) ?? [];
  if (!what || OCCASION.test(say([...left, right[0]]))) return false;
  // "Heels for dinner and boots" is parted at its "and".
  if (/^(?:and|or|with|&|\+)$/i.test(right[0])) return false;
  return !BELONGS.test(what.split(" ").at(-1) ?? "") && firstThing(right);
}

/** Whether the next thing starts at this word, going by the word itself. */
function startsNext(words: string[], from: number, at: number): boolean {
  const left = words.slice(from, at);
  const word = words[at];
  const next = words[at + 1];
  if (/^[x×]\d{1,2}$/i.test(words[at - 1])) return true;
  if (GOES_ON.test(words[at - 1])) return false;
  if (afterOccasion(left, words.slice(at, nextMark(words, at)))) return true;
  // "Black turtleneck Uggs", at the end too.
  if (brandEnding(word)?.isThing && isThing(left) && !goesOn(left, [word])) {
    return true;
  }
  if (next === undefined) return false;
  // Only "so" and "I need to bring" so far.
  if (withoutTalk(`${say(left)} my it`) === "my it") return false;
  if (/^(?:my|our|another)$/i.test(word)) return true;
  if (/^(?:i|we|i['’]ll|i['’]m|we['’]ll|also|then|plus)$/i.test(word)) {
    const rest = words.slice(at);
    return isThing(left) && withoutTalk(say(rest)) !== say(rest);
  }
  // "Black turtleneck blue jeans", "jeans Fashion Nova top", "hat ski jacket".
  const isAhead = isLook(word) || FOR_WHAT.test(word) || brandEnding(word);
  if (isAhead && isThing(left)) {
    const right = words.slice(at, nextMark(words, at));
    const isShade = left.every((one) => isLook(one) || SHADES.test(one));
    if (!isShade && !goesOn(left, right) && firstThing(right)) return true;
  }
  const isCount = COUNT.test(word);
  if (!isCount && !/^(?:an?|some|the)$/i.test(word)) return false;
  if (isCount) {
    // "One-piece" and "2 bottles", but "2 bottles of wine" are a thing.
    if (MEASURES.test(next) && words[at + 2]?.toLowerCase() !== "of") {
      return false;
    }
    // "iPhone 15 charger", and "Switch 2" at the end.
    if (/\d/.test(word) && Number.parseInt(word, 10) > 12) return false;
    if (/\d/.test(word)) return isThing(left);
  }
  return isThing(left) || isThing(words.slice(at, nextMark(words, at + 1)));
}

/** Said before clothes, and no end of anything. */
const FOR_WHAT =
  /^(?:ski|snow|snowboard|rain|hiking|running|workout|thermal)$/i;
/** Makeup and drinks, and colors: "blush pink dress". */
const SHADES = /^(?:blush|champagne|coral|mint|bronzer?|highlighter)$/i;

/** Whether a thing is named early on, and not only looks: "black leather". */
const firstThing = (words: string[]) =>
  words.some((_, at) => at < 5 && isKnownThing(say(words.slice(0, at + 1))));

/** Where a following thing could start, which is where this one ends. */
function nextMark(words: string[], from: number): number {
  const at = words.findIndex(
    (word, index) =>
      index > from &&
      (COUNT.test(word) ||
        /^(?:an?|my|our|some|another|and|or|&|\+)$/i.test(word)),
  );
  return at < 0 ? words.length : at;
}

/** Things said bare, one after the other: "toothbrush toothpaste shampoo". */
const ENOUGH_IN_A_ROW = 4;
/** With nothing but names the list knows, as in "hair dryer curling iron hat". */
const ENOUGH_NAMES = 3;
const JOINS = /^(?:and|&|\+)$/i;
/** No name is made of a "warm hat scarf". */
const isForTheCold = (words: string[]) => fileItem(say(words)).kind === "warm";

/** "Powder foundation" and a "concealer brush". */
const ONE_MAKEUP = /^powder | (?:primer|powder|brush|sponge|remover|palette)$/i;

/** After one of these words a piece only says more: "fleece lined leggings". */
const SAYS_HOW =
  /^(?:lined|trimmed|trim|style|length|print|colou?red|neck|waist(?:ed)?|sleeved?|toe|cut|up|down|proof|handle|strap|loop|and|or|&|\+|with)$/i;
const WORN = /^(?:clothing|shoes|accessories\/(?:warm|extras|jewelry|bags))/;

/** "Ski jacket" and "hat", "Zara top" and "rain boots": worn in two places. */
function areTwoPieces([one, other]: string[][]): boolean {
  const [first, second] = [kindSaid(one), kindSaid(other)];
  return (
    one.length + other.length > 2 &&
    first !== second &&
    WORN.test(first) &&
    WORN.test(second) &&
    !SAYS_HOW.test(other[0])
  );
}

/** Whether these names stand for themselves, and don't make up a longer one. */
function areNames(things: string[][]): boolean {
  const names = things.map((words) =>
    say(words).replace(/^(?:and|&|\+|with)\s+/i, ""),
  );
  if (things.length > 1 && things.every(isForTheCold)) return true;
  if (things.length === 2 && areTwoPieces(things)) return true;
  // "Snow boot bag" and "laptop charger case" go on to the last word.
  const isOne =
    BELONGS.test(names.at(-1) ?? "") && !JOINS.test(things.at(-1)?.[0] ?? "");
  if (isOne || !names.every(isDescribedName)) return false;
  if (names.length >= ENOUGH_NAMES) return true;
  // Two can be one thing, like a "camera backpack". These never are.
  return (
    names.length === 2 &&
    // "Lip balm with SPF".
    !/^with$/i.test(things[1][0]) &&
    (names.every((name) => name.includes(" ")) ||
      names.every((name) => fileItem(name).category === "toiletries") ||
      TWO_DEVICES.test(names.join(" ")) ||
      (names.every((name) => fileItem(name).kind === "makeup") &&
        !ONE_MAKEUP.test(names.join(" "))))
  );
}

/** "iPhone iPad", but not a "laptop computer" or a "phone tripod". */
const TWO_DEVICES =
  /^(?:i ?phone|cell ?phone|i ?pad|macbook|laptop|computer|tablet|kindle|camera|air ?pods|head ?phones) (?:i ?phone|i ?pad|macbook|laptop|kindle|air ?pods|apple watch)$/i;

/** "Black dress" and "warm wool socks" each count as one of them. */
const MOST_BEFORE = 2;

/**
 * Parts a stretch in which every word belongs to something the list knows. A
 * few could be one long name, a "ski boot bag": see `areNames`. What comes
 * after "and" stays with what is before it, which `withCommas` looks at next.
 */
function inARow(words: string[]): string[][] | null {
  const things: string[][] = [];
  let at = 0;
  while (at < words.length) {
    // "Size 8" and "for the bus" are about the thing before them.
    if (ABOUT_IT.test(words[at]) && !/^with$/i.test(words[at])) return null;
    const end = nameEnd(words, at);
    if (end === null) return null;
    things.push(words.slice(at, end));
    at = end;
  }
  if (things.length < ENOUGH_IN_A_ROW && !areNames(things)) return null;
  const parts: string[][] = [];
  for (const thing of things) {
    const last = parts.at(-1);
    if (last && JOINS.test(thing[0])) last.push(...thing);
    else parts.push([...thing]);
  }
  return parts;
}

/**
 * "Foundation concealer mascara and a birthday cake": a row that ends at an
 * "and" is one, whatever comes after it. The "and" stays, as in `inARow`.
 */
function aroundAnd(words: string[]): string[][] | null {
  const at = words.findIndex((word) => JOINS.test(word));
  if (at < 1 || at === words.length - 1) return null;
  const left = words.slice(0, at);
  const right = words.slice(at + 1);
  const before = inARow(left);
  const after = inARow(right) ?? aroundAnd(right);
  if (!before && !after) return null;
  const parts = before ?? [left];
  const [next, ...others] = after ?? [right];
  return [
    ...parts.slice(0, -1),
    [...(parts.at(-1) ?? []), words[at], ...next],
    ...others,
  ];
}

function nameEnd(words: string[], from: number): number | null {
  const last = Math.min(from + MOST_BEFORE, words.length - 1);
  for (let start = from; start <= last; start++) {
    for (let end = Math.min(start + 4, words.length); end > start; end--) {
      const name = say(words.slice(start, end));
      if (!isKnownName(name)) continue;
      return goesOn(words.slice(from, end), words.slice(end))
        ? nameEnd(words, end)
        : end;
    }
  }
  return null;
}

/** What a thing is for, or comes with, up to what it is called itself. */
const ABOUT_IT = /^(?:for|with|without|from|in|of|to|size|spf|type|number)$/i;
/** More about the thing before them, and nothing by themselves. */
const TAILS =
  /^(?:stuff|things?|sticks?|packs?|rolls?|tubes?|jars?|bottles?|refills?|sprays?|bars?|pads?|pins?|ones?)$/i;
/** "Tissues" and an "opener" are things, "electric" and "Vermont" are not. */
const SOUNDS_LIKE_A_THING = /(?:[^s]s|[eo]r)$/i;
const VERY = /^(?:really|very|super|extra|pretty|too|so)$/i;

/** Where a name the list knows ends that starts here, looks included. */
function knownEnd(words: string[], from: number): number | null {
  let start = from;
  const isInFront = (word: string) =>
    isLook(word) ||
    COUNT.test(word) ||
    FOR_WHAT.test(word) ||
    Boolean(brandEnding(word)) ||
    /^(?:and|&|\+|an?|my|our|some|the|big|little|small|new|old|warm|cute|nice|comfy|cozy|thick|thin|tall|soft|heavy|good|other|extra)$/i.test(
      word,
    );
  for (; start < words.length; start++) {
    for (let end = Math.min(start + 4, words.length); end > start; end--) {
      if (!isKnownName(say(words.slice(start, end)))) continue;
      const isLonger = goesOn(words.slice(from, end), words.slice(end));
      return (isLonger && knownEnd(words, end)) || end;
    }
    if (!isInFront(words[start])) return null;
  }
  return null;
}

/** What a dress or a coat has, and a thing by itself elsewhere. */
const PART_OF_IT = /^with an? \S+ (?:skirt|top|belt)$/i;

/** Before "of", how many there are, and no thing. */
const HOW_MANY = /^(?:pairs?|couple|bunch|sets?)$/i;
/** "Knee high" socks: words the list doesn't know, in front of one it does. */
const MOST_LIKE = 2;
/** Where "of thick socks" ends: with the socks, whatever they are like. */
function pairEnd(words: string[], from: number): number | null {
  for (let at = from; at <= from + MOST_LIKE && at < words.length; at++) {
    const end = knownEnd(words, at);
    if (end !== null) return end;
    // A pair "of pliers" is over there.
    const isOver = /[^s]s$/i.test(words[at]) || ABOUT_IT.test(words[at]);
    if (isOver || JOINS.test(words[at])) return null;
  }
  return null;
}

/** Where "for the hot tub" ends: at the next thing the list knows. */
function aboutEnd(words: string[], from: number): number {
  if (/^(?:size|spf|type|number)$/i.test(words[from])) {
    return Math.min(from + 2, words.length);
  }
  let at = from + 1;
  while (at < words.length && /^(?:the|my|our|an?|her|his)$/i.test(words[at])) {
    at += 1;
  }
  // "With a full skirt" is one look, though "full" is no word the list knows.
  if (PART_OF_IT.test(say(words.slice(from, at + 2)))) return at + 2;
  if (/^of$/i.test(words[from]) && HOW_MANY.test(words[from - 1] ?? "")) {
    const end = pairEnd(words, at);
    if (end !== null) return end;
  }
  // "Bra for the dress" ends with the dress, "snacks for the bus" with the bus.
  at = Math.min(knownEnd(words, at) ?? at + 1, words.length);
  while (
    at < words.length &&
    knownEnd(words, at) === null &&
    !JOINS.test(words[at]) &&
    !ABOUT_IT.test(words[at])
  ) {
    at += 1;
  }
  return at;
}

/**
 * Things said bare with something between them the list doesn't know, or with
 * what one of them is for: "toothbrush hoobastank floss razor", "snacks for the
 * bus gum". What is known is parted, and what isn't stands by itself.
 */
function amongOthers(said: string[]): string[][] | null {
  // "I need to bring" goes along with the first thing, and off it later.
  const line = say(said);
  const plainly = withoutTalk(line);
  const lead = line.slice(0, Math.max(line.indexOf(plainly), 0)).trim();
  const words = plainly.split(" ");
  const parts: string[][] = [];
  let known = 0;
  let unknown: string[] = [];
  let hasOther = false;
  let isAfterAbout = false;
  const letGo = () => {
    if (unknown.length > 0) parts.push(unknown);
    unknown = [];
  };
  let at = 0;
  while (at < words.length) {
    const last = parts.at(-1);
    if (ABOUT_IT.test(words[at]) && (unknown.length > 0 || last)) {
      const end = aboutEnd(words, at);
      if (unknown.length > 0) letGo();
      parts.at(-1)?.push(...words.slice(at, end));
      isAfterAbout ||= end < words.length && knownEnd(words, end) !== null;
      hasOther = true;
      at = end;
      continue;
    }
    const end = knownEnd(words, at);
    if (end !== null) {
      const [first] = unknown;
      const goesInFront =
        first !== undefined &&
        (VERY.test(first) ||
          (unknown.length === 1 && !SOUNDS_LIKE_A_THING.test(first)));
      if (!goesInFront) letGo();
      parts.push([...unknown, ...words.slice(at, end)]);
      unknown = [];
      known += 1;
      at = end;
      continue;
    }
    hasOther = true;
    const isMore = TAILS.test(words[at]) || BELONGS.test(words[at]);
    if (isMore && last && unknown.length === 0) last.push(words[at]);
    else unknown.push(words[at]);
    at += 1;
  }
  letGo();
  const isEnough = known >= ENOUGH_NAMES || isAfterAbout;
  if (!hasOther || parts.length < 2) return null;
  if (!isEnough) return beforeAbout(said);
  if (lead) parts[0].unshift(...lead.split(" "));
  // An "and" stays with what is before it, which `withCommas` looks at next.
  return parts.reduce<string[][]>((all, part) => {
    if (JOINS.test(part[0]) && all.length > 0) all.at(-1)?.push(...part);
    else all.push(part);
    return all;
  }, []);
}

/** "Wine opener blanket for the bus" is a row up to what the last is for. */
function beforeAbout(words: string[]): string[][] | null {
  const at = words.findIndex((word) => ABOUT_IT.test(word));
  const row = at > 0 ? inARow(words.slice(0, at)) : null;
  if (!row || row.length < 2) return null;
  return [...row.slice(0, -1), [...(row.at(-1) ?? []), ...words.slice(at)]];
}

/** "Wool socks black boots": after "socks" comes something else. */
function afterMany(words: string[]): string[][] {
  if (ABOUT.test(` ${say(words)} `)) return [words];
  for (let at = 1; at < words.length; at++) {
    if (GOES_ON.test(words[at]) || GOES_ON.test(words[at - 1])) continue;
    const left = words.slice(0, at);
    const right = words.slice(at, nextMark(words, at));
    const isMany = /[^s]s$/i.test(words[at - 1]) && isThing(left);
    if (!isMany || !isKnownThing(say(right))) continue;
    if (isKnownName(say(words.slice(at - 1)))) continue;
    if (goesOn(left, right)) continue;
    // "Sunglasses hard case" is one, "socks makeup bag" are two.
    const owned = right.findIndex((word) => BELONGS.test(word));
    if (owned >= 0 && !isKnownThing(say(right.slice(0, owned)))) continue;
    return [left, ...afterMany(words.slice(at))];
  }
  return [words];
}

/** "Okay, so, boots": somebody getting to the thing, with a pause after it. */
const ON_THE_WAY =
  /(^|[,;\n])\s*(?:um+|uh+|oh|ok(?:ay)?|so|also|and|then|well|yeah|yes|maybe|please|(?:oh )?(?:no,? )?wait|actually|i mean|scratch that|let['’]s see)\.*\s*(?=[,;]\s*\S)/gi;
/** "Cover up, oh and hand warmers": somebody thinking of the next one. */
const NEXT_ONE =
  /\s+(?:oh|um+|uh+)(?:\s+(?:and|also|yeah|yes|wait))*\s+(?=\S)|\s+(?:and also|and then|and oh|and maybe|oh and)\s+(?=\S)/gi;

/** A full stop ends a thing, except after "Dr." and a single letter. */
const STOPS = /(\S*?)([.!?]+)(?=\s|$)/g;
const SHORT = /^(?:dr|mr|mrs|ms|st|no|vs|oz|jr|sr|approx|\p{L}|.*\.\p{L})$/iu;
const atStops = (line: string) =>
  line.replace(STOPS, (all, word: string) =>
    !word || SHORT.test(word) ? all : `${word},`,
  );

/**
 * A line as it was spoken, with a comma wherever the next thing starts. A
 * phone writes down no commas when nobody pauses: "three pairs of wool socks
 * two sweaters my black boots" are three things. A number, "my", "a" or "I
 * also need" starts one, and so does the end of something the list knows.
 */
export function partSpoken(line: string): string {
  return atStops(line.replace(ON_THE_WAY, "$1").replace(NEXT_ONE, ", "))
    .split(/([,;\n]+)/)
    .map((piece, index) => (index % 2 ? piece : partPiece(piece)))
    .join("");
}

/** "Jeans I got from Zara" are jeans from Zara. */
const GOT_AT =
  /\s+(?:that |which )?(?:i|we)(?:['’]ve)? (?:just |already )?(?:got|bought|ordered|purchased|picked up|found) (?:from|at|on|in)\s+(?=\S)/gi;

const SHOPS =
  /^(?:target|amazon|walmart|costco|marshalls|ross|macy['’]?s|nordstrom|kohl['’]?s|sephora|ulta|cvs|walgreens|etsy|poshmark|depop|rei|burlington)$/i;
/** The place at the front of these words: "Zara", "TJ Maxx". */
function shopEnd(words: string[]): number {
  const isPlace = (word: string) =>
    SHOPS.test(word) ||
    Boolean(brandEnding(word)) ||
    (/^\p{Lu}/u.test(word) && !isLook(word) && !isKnownThing(word));
  const end = words.findIndex((word) => !isPlace(word));
  return end < 0 ? words.length : end;
}

/** "Jeans from Zara black boots": the place ends one thing. */
function partAfterShop(words: string[]): string | null {
  const from = words.findIndex((word) => /^from$/i.test(word));
  const right = words.slice(from + 1);
  const end = shopEnd(right);
  if (from < 1 || end === 0) return null;
  const left = `${partPiece(say(words.slice(0, from)))} from ${say(right.slice(0, end))}`;
  const rest = right.slice(end);
  if (rest.length === 0) return left;
  const isNew = !JOINS.test(rest[0]) && !GOES_ON.test(rest[0]);
  return left + (isNew ? ", " : " ") + partPiece(say(rest));
}

function partPiece(said: string): string {
  const piece = said.replace(GOT_AT, " from ");
  const words = piece.trim().split(/\s+/);
  const atShop = partAfterShop(words);
  if (atShop) return said.match(/^\s*/)?.[0] + atShop + said.match(/\s*$/)?.[0];
  if (words.length < 2) return piece;
  const stretches: string[][] = [];
  let from = 0;
  for (let at = 1; at < words.length; at++) {
    if (!startsNext(words, from, at)) continue;
    stretches.push(words.slice(from, at));
    from = at;
  }
  stretches.push(words.slice(from));
  const things = stretches.flatMap(
    (words) =>
      inARow(words) ??
      amongOthers(words) ??
      aroundAnd(words) ??
      afterMany(words),
  );
  if (things.length < 2) return piece;
  const [lead] = piece.match(/^\s*/) ?? [""];
  const [trail] = piece.match(/\s*$/) ?? [""];
  return lead + things.map(say).join(", ") + trail;
}
