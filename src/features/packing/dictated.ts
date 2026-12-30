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
  /^(?:um+|uh+|er+|oh|ok(?:ay)?|so|also|and|then|maybe|probably|let['’]s see|please)[\s,]+(?=\S)/i;
const TALK =
  "need|needs|want|wanna|have|had|got|gotta|going|gonna|would|will|should|must|might|could|can|also|still|really|just|definitely|probably|am|are|like|think|to|be|i|we|bring|bringing|pack|packing|take|taking|add|get|grab|buy|wear|wearing";
const OPENERS = [
  // "I need to bring", "we're going to want", "I'll take".
  new RegExp(`^(?:i|we)(?:['’](?:ll|m|d|ve|re))?(?:\\s+(?:${TALK}))+\\s+`, "i"),
  /^(?:i|we)['’](?:ll|m|d|ve|re)\s+/i,
  /^(?:please\s+)?(?:don['’]t|do not) forget\s+(?:about\s+)?(?:to\s+(?:bring|pack|take|add)\s+)?/i,
  /^(?:remember|make sure)\s+(?:(?:that\s+)?(?:i|we)\s+(?:have|bring|pack|take)|to\s+(?:have|bring|pack|take|add))\s+/i,
  /^(?:let['’]s|let us)\s+(?:bring|pack|take|add)\s+/i,
  /^(?:to\s+)?(?:bring|add)\s+/i,
  // Not a "pack of gum" or "take-out".
  /^(?:to\s+)?(?:pack|take|get|grab|buy)\s+(?=(?:an?|my|our|some|the|\d+)\s|(?:one|two|three|four|five|six)\s)/i,
];
/** "Sam needs his ski gloves" and "she needs her boots". */
const NEEDS =
  /^(\p{L}[\p{L}'’-]*)\s+(?:also\s+)?(?:needs|wants)\s+(?:to\s+(?:bring|pack|take)\s+)?(?:his|hers?|their|an?|some)\s+(?=\S)/iu;
const SOMEONE = /^(?:he|she|it|who|that|everyone|everybody|someone|somebody)$/i;
const CLOSERS =
  /\s+(?:too|as well|also|please|thanks|thank you|i think|i guess|for sure)$/i;

/** "I also need my boots, please" is about "my boots". */
export function withoutTalk(said: string): string {
  let text = said.trim();
  for (let before = ""; before !== text; ) {
    before = text;
    text = text.replace(FILLER, "").replace(CLOSERS, "");
    for (const opener of OPENERS) text = text.replace(opener, "");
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
  /^(?:ski|snowboard|allergy|prescription|motion sickness|nausea|long sleeve|short sleeve|thermal|workout)$/i;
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
  const brand = brandEnding(say(name));
  if (!brand) return false;
  if (!brand.means) return true;
  const isSameKind = kindSaid(name) === kindSaid([rest[0]]);
  return brand.isThing || brandEnding(rest[0]) ? isSameKind : true;
}

const say = (words: string[]) => words.join(" ");
/** What there is on this stretch, without its number and "my". */
const bare = (words: string[]) =>
  withoutTalk(say(words))
    .replace(ARTICLE, "")
    .replace(AMOUNT, "")
    .replace(PAIRS, "")
    .replace(ARTICLE, "");
const isThing = (words: string[]) => isKnownThing(bare(words));

/** Whether the next thing starts at this word, going by the word itself. */
function startsNext(words: string[], from: number, at: number): boolean {
  const left = words.slice(from, at);
  const word = words[at];
  const next = words[at + 1];
  if (/^[x×]\d{1,2}$/i.test(words[at - 1])) return true;
  if (GOES_ON.test(words[at - 1])) return false;
  // "Black turtleneck Uggs", at the end too.
  if (brandEnding(word)?.isThing && isThing(left) && !goesOn(left, [word])) {
    return true;
  }
  if (next === undefined) return false;
  // Only "so" and "I need to bring" so far.
  if (withoutTalk(`${say(left)} it`) === "it") return false;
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
  return atStops(line)
    .split(/([,;\n]+)/)
    .map((piece, index) => (index % 2 ? piece : partPiece(piece)))
    .join("");
}

function partPiece(piece: string): string {
  const words = piece.trim().split(/\s+/);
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
    (words) => inARow(words) ?? afterMany(words),
  );
  if (things.length < 2) return piece;
  const [lead] = piece.match(/^\s*/) ?? [""];
  const [trail] = piece.match(/\s*$/) ?? [""];
  return lead + things.map(say).join(", ") + trail;
}
