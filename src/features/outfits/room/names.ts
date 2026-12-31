import { brandSlot } from "../croquis/brands";
import { COLORS } from "../croquis/croquis";
import { type Slot, slotByName } from "../garments";

/** What the empty hanger on each part's rail says. */
export const NONE: Record<Slot, string> = {
  beauty: "None",
  layer: "No coat",
  dress: "No dress",
  top: "No top",
  bottom: "No bottoms",
  under: "None",
  shoes: "No shoes",
  bag: "No bag",
  accessory: "None",
  extra: "None",
};

/** For a part with nothing in it: what its button says, and an example. */
export const FIRST: Record<Slot, { add: string; like: string }> = {
  beauty: { add: "Add makeup or hair", like: "Red lipstick" },
  layer: { add: "Add a coat", like: "Camel coat" },
  dress: { add: "Add a dress", like: "Black dress" },
  top: { add: "Add a top", like: "Black turtleneck" },
  bottom: { add: "Add pants or a skirt", like: "Blue jeans" },
  // A bra and underwear are taken as given, so nothing asks for them.
  under: { add: "Add tights or socks", like: "Black tights" },
  shoes: { add: "Add shoes", like: "Ankle boots" },
  bag: { add: "Add a bag", like: "Black crossbody bag" },
  accessory: { add: "Add an accessory", like: "Gold earrings" },
  extra: { add: "Add something else", like: "Phone charger" },
};

// Words that say too little on their own: a "puffer jacket" is a "Puffer".
const PLAIN =
  /^(jackets?|tops?|shirts?|pants|trousers|boots?|shoes?|bags?|hats?|heels|sneakers|set|suit|outfit)$/i;
// Boots and hats people call by this word alone.
const KNOWN = /^(cowboy|chelsea|combat|hiking|running)$/i;
/** Where the rest of a name begins: "blouse from Nana", "tights, black". */
const REST =
  /[,(]|\s(?:and|at|by|for|from|i|in|like|on|over|that|to|under|which|with|without|w\/)(?=\s|$)/i;
/** The "of" of a "pair of jeans" says nothing about them. */
const SMALL = /^(an?|and|her|his|in|my|of|on|the|to|with)$/i;
/** Half a word: nobody wears "Johns". */
const HALF = /^(johns|flops)$/i;
const ROOM = 11;

const isColor = (word: string) =>
  COLORS.some(([words]) => word.match(words)?.[0].length === word.length);
const title = (words: string) => words[0].toUpperCase() + words.slice(1);
const wordsOf = (text: string) => text.split(/\s+/).filter(Boolean);
const partOf = (word: string) => slotByName(word) ?? brandSlot(word);

/**
 * A name up to where it only tells more: "Silk blouse", and "from Nana". A
 * "black and white dress" is only named at the end, so that is one half.
 */
function halves(name: string): [string[], string[]] {
  const at = name.search(REST);
  const said = wordsOf(at < 0 ? name : name.slice(0, at));
  const rest = wordsOf(name).slice(said.length);
  const isLate = !said.some(slotByName) && rest.some(slotByName);
  return said.length === 0 || isLate ? [[...said, ...rest], []] : [said, rest];
}

/** With "Long johns" and "Flip flops" as the one word each of them is. */
const joined = (words: string[]) =>
  words.flatMap((word, at) => {
    if (HALF.test(words[at + 1])) return [];
    return at > 0 && HALF.test(word) ? `${words[at - 1]} ${word}` : word;
  });

/** The word that says what a piece is, and the one before it if it helps. */
function saidIn(all: string[]): [last?: string, before?: string] {
  const words = joined(all);
  // "Blouse size 8" is a blouse.
  const known = words.findLastIndex((word) => slotByName(word));
  const at = known < 0 ? words.length - 1 : known;
  const before = words[at - 1];
  const isSmall = known >= 0 && before && SMALL.test(before);
  return [words[at], isSmall ? undefined : before];
}

/**
 * Of the two, the one that says it alone: "Puffer" of a puffer jacket, but
 * "Trousers" of wool trousers, or there is only the cloth to read.
 */
function alone(last: string, before?: string): string {
  if (!before || !PLAIN.test(last)) return last;
  const part = slotByName(before);
  const says = KNOWN.test(before) || (part && part === slotByName(last));
  return says ? before : last;
}

/** One or two words for a small label: "Camel wool coat" is "Wool coat". */
export function shortName(name: string): string {
  const [all] = halves(name);
  const words = all.filter((word) => !isColor(word.toLowerCase()));
  const [last = all.at(-1) ?? name, before] = saidIn(words);
  const isShort = before && `${before} ${last}`.length <= ROOM;
  return title(isShort ? `${before} ${last}` : alone(last, before));
}

/** The one word a piece goes by: "Plaid pleated skirt" is "Skirt". */
export function wordFor(name: string): string {
  const [all] = halves(name);
  const [last = name, before] = saidIn(all);
  return title(alone(last, before));
}

/** What a piece is called whose own name doesn't say what it is. */
const PART: Partial<Record<Slot, string>> = {
  layer: "Coat",
  dress: "Dress",
  top: "Top",
  bottom: "Bottoms",
  shoes: "Shoes",
  bag: "Bag",
};

/**
 * What each piece on her is, in one word: "Coat", "Boots". Two of one kind go
 * by what sets them apart instead, and one with a name of its own by that:
 * "Lucky one", or "Dress" where it is too long.
 */
export function kindNames(
  pieces: { id: string; name: string; slot: Slot }[],
): Map<string, string> {
  const kinds = pieces.map(({ name, slot }) => {
    const words = joined(
      halves(name)[0].flatMap((word) => word.match(/[\p{L}\d’'-]+/gu) ?? []),
    );
    const kind =
      words.findLast((word) => slotByName(word)) ??
      words.findLast((word) => !isColor(word.toLowerCase()));
    if (kind && !partOf(kind)) {
      if (name.length <= ROOM) return title(name);
      if (PART[slot]) return PART[slot];
    }
    return title((kind ?? words.at(-1) ?? name).toLowerCase());
  });
  const short = shortNames(pieces);
  return new Map(
    pieces.map(({ id }, at) => {
      const isAlone = kinds.indexOf(kinds[at]) === kinds.lastIndexOf(kinds[at]);
      return [id, (!isAlone && short.get(id)) || kinds[at]];
    }),
  );
}

/**
 * Short names for pieces that hang side by side. Two that would read the same
 * go by what sets them apart, mostly the color: "Cream" and "Grey", under two
 * pictures of a sweater.
 */
export function shortNames(
  pieces: { id: string; name: string }[],
): Map<string, string> {
  const short = pieces.map((piece) => shortName(piece.name));
  return new Map(
    pieces.map((piece, place) => {
      const alike = pieces.filter(
        (_, at) => at !== place && short[at] === short[place],
      );
      if (alike.length === 0) return [piece.id, short[place]];
      const differs = (word: string) =>
        alike.some(
          (other) =>
            !wordsOf(other.name.toLowerCase()).includes(word.toLowerCase()),
        );
      const [said, rest] = halves(piece.name).map((half) =>
        half.filter(differs),
      );
      const [first, second] = said.length > 0 ? said : rest;
      if (!first) return [piece.id, short[place]];
      const both = `${first} ${second}`;
      return [piece.id, title(second && both.length <= ROOM ? both : first)];
    }),
  );
}
