import {
  brandEnding,
  glued,
  unglued,
  withoutBrand,
} from "@/features/outfits/croquis/brands";
import {
  ARTICLE,
  BELONGS,
  DESCRIBES,
  NUMBER_WORDS,
  PAIRS,
  partSpoken,
  withoutTalk,
} from "./dictated";
import { eachOne } from "./each-one";
import { isKnownName, isKnownThing, plain } from "./words";

export type QuickItem = { name: string; quantity: number };

const MAX_QUANTITY = 99;

const WORDED = new RegExp(
  // "One-piece swimsuit", "two piece suit" and "six pack of beer" are names.
  `^(${Object.keys(NUMBER_WORDS).join("|")})\\s+(?!(?:pieces?|pack)\\b)(.+)$`,
  "i",
);
function parseOne(raw: string): QuickItem | null {
  // "Dress, tights, and boots", or a line that stops at "socks and".
  // In a row, "makeup bag with foundation mascara" leaves a "with".
  let name = withoutTalk(raw.trim().replace(/^(?:and|with)\s+/i, ""))
    .replace(/\s+(?:and|&|\+)$/i, "")
    .replace(/^a\s+couple\s+(?:of\s+)?/i, "2 ")
    .replace(/^a\s+dozen\s+/i, "12 ")
    .replace(/^a\s+few\s+/i, "")
    // "My two sweaters".
    .replace(ARTICLE, "");
  let quantity = 1;
  // "3 socks", "three socks", "3x socks", "socks x3" and "socks ×3" all mean three.
  const leading = name.match(/^(\d{1,2})\s*[x×]?\s+(?!pack\b)(.+)$/i);
  const trailing = name.match(/^(.+?)\s*[x×]\s*(\d{1,2})$/i);
  const worded = name.match(WORDED);
  if (leading) {
    quantity = Number(leading[1]);
    name = leading[2];
  } else if (worded) {
    quantity = NUMBER_WORDS[worded[1].toLowerCase()];
    name = worded[2];
  } else if (trailing) {
    quantity = Number(trailing[2]);
    name = trailing[1];
  }
  // "2 pairs of socks" are socks, twice.
  name = name.trim().replace(PAIRS, "").replace(ARTICLE, "").slice(0, 120);
  if (!name) return null;
  return {
    // An iPad keeps its small letter.
    name: /^[a-z][A-Z]/.test(name)
      ? name
      : name[0].toUpperCase() + name.slice(1),
    quantity: Math.min(Math.max(quantity, 1), MAX_QUANTITY),
  };
}

const AND = /(\s+(?:and|&|\+)\s+)/i;
/** What follows one of these is about the thing, or about both of them. */
const ABOUT = /\s(?:for|with|from|in|of)\s/i;
/** "Pink heels", "for" and "dinner". */
const SAYS_MORE = /^(.*?\S)\s+(for|with|from|in|of)\s+(\S.*)$/i;

/** After "and", one of these starts a thing of its own. */
const STARTS = new RegExp(
  `^\\s*(?:an?|the|my|our|some|another|\\d{1,2}|${Object.keys(NUMBER_WORDS).join("|")})\\s`,
  "i",
);
/** "A red and a blue sweater" is not a red. */
const LOOKS =
  /^(?:black|white|red|blue|navy|green|pink|purple|yellow|orange|brown|beige|tan|gray|grey|gold|silver|cream|big|small|long|short|warm|light|dark|thick|thin)$/i;

/** "Phone and laptop charger" is about two chargers, not about a phone. */
function shareAnEnd(one: string, other: string): boolean {
  const words = other.split(/\s+/);
  // "Laptop and laptop charger" says the laptop itself.
  if (words.length < 2 || plain(other).startsWith(`${plain(one)} `)) {
    return false;
  }
  // "Nike and Adidas socks" are all socks.
  const brand = brandEnding(one);
  if (brand && !brand.isThing && withoutBrand(other) !== other) return true;
  return (
    DESCRIBES.test(one) ||
    (isKnownName(other) && isKnownName(`${one} ${words.at(-1)}`))
  );
}

/** Whether it is a thing by its first words: "boots for the snow". */
const isThing = (name: string) =>
  isKnownThing(name) || isKnownThing(SAYS_MORE.exec(name)?.[1] ?? "");

/**
 * What stands before an "and" that comes after "for dinner" or "with lipstick",
 * if a new thing follows it. "Heels for dinner and boots" are two, "a bag for
 * shoes and boots" is one, and "a makeup bag with foundation and lipstick" is
 * three: each of them has to be packed.
 */
function partAfterMore(
  left: string,
  one: string,
  right: string,
  other: string,
): string[] | null {
  const [, it, word, about] = SAYS_MORE.exec(one) ?? [];
  if (!it || !isThing(other)) return null;
  const isAboutThing = isKnownThing(parseOne(about)?.name ?? "");
  if (!isAboutThing) return [left];
  if (/^with$/i.test(word) && isKnownThing(it) && !ABOUT.test(about)) {
    const [bag, ...inside] = left.split(/\s+with\s+/i);
    return [bag, inside.join(" with ")];
  }
  const holds = BELONGS.test(it.split(/\s+/).at(-1) ?? "");
  return STARTS.test(right) && !holds ? [left] : null;
}

/**
 * The things before an "and", when it stands between two things, or null when
 * it is inside the name of one.
 */
function thingsBefore(
  left: string,
  right: string,
  stillTyping: boolean,
): string[] | null {
  const one = parseOne(left)?.name;
  const other = parseOne(right)?.name;
  if (one && ABOUT.test(one)) {
    return other ? partAfterMore(left, one, right, other) : null;
  }
  const areTwo = (yes: boolean) => (yes ? [left] : null);
  // "Two hats and the book for Mom": "the" starts something new.
  if (one && other && STARTS.test(right) && !LOOKS.test(one)) {
    if (isKnownThing(one) || isKnownThing(other)) return [left];
  }
  if (!one || !isKnownThing(one)) return null;
  if (!other) return areTwo(stillTyping);
  if (ABOUT.test(other) || shareAnEnd(one, other)) return null;
  return areTwo(stillTyping || isKnownThing(other));
}

/** The things on a line without commas. */
function partAtAnd(line: string, stillTyping: boolean): string[] {
  // Every other one is an "and".
  const [first, ...rest] = line.split(AND);
  const things = [first];
  let from = 0;
  while (from < rest.length) {
    const left = things[things.length - 1];
    let to = from + 2;
    let right = rest[from + 1];
    // "Hat and black and white scarf": "black" is nothing by itself.
    while (to < rest.length && !isKnownThing(parseOne(right)?.name ?? "")) {
      right += rest[to] + rest[to + 1];
      to += 2;
    }
    const before = thingsBefore(left, right, stillTyping && to >= rest.length);
    if (before) {
      things.splice(-1, 1, ...before, right);
      from = to;
    } else {
      things[things.length - 1] = left + rest[from] + rest[from + 1];
      from += 2;
    }
  }
  return things;
}

/** Every thing on a line with its brands held together, commas between them. */
function parted(line: string, stillTyping = false): string {
  const pieces = partSpoken(eachOne(line)).split(/([,;\n]+)/);
  return pieces
    .map((piece, at) =>
      partAtAnd(piece, stillTyping && at === pieces.length - 1).join(", "),
    )
    .join("");
}

/**
 * Puts a comma wherever the next thing starts on a line that was spoken, and
 * for every "and" between two things the list knows: "socks and
 * phone charger" are two, "salt and pepper" and "a black and white scarf" are
 * one. While it is typed, what comes after the last one need not be known yet.
 */
export const withCommas = (line: string, stillTyping = false): string =>
  unglued(parted(glued(line), stillTyping));

/**
 * Turns whatever was typed into the add box into items. One line can hold
 * several, separated by commas, semicolons, new lines, or "and", or just said
 * one after the other: "3 socks, charger and toothbrush" is three items.
 */
export function parseQuickAdd(input: string): QuickItem[] {
  return parted(glued(input))
    .split(/[,;\n]+/)
    .map(parseOne)
    .filter((item): item is QuickItem => item !== null)
    .map((item) => ({ ...item, name: unglued(item.name) }));
}
