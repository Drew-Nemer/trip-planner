import {
  ARTICLE,
  DESCRIBES,
  NUMBER_WORDS,
  PAIRS,
  partSpoken,
  withoutTalk,
} from "./dictated";
import { isKnownName, isKnownThing } from "./words";

export type QuickItem = { name: string; quantity: number };

const MAX_QUANTITY = 99;

const WORDED = new RegExp(
  // "One-piece swimsuit" and "two piece suit" are names.
  `^(${Object.keys(NUMBER_WORDS).join("|")})\\s+(?!pieces?\\b)(.+)$`,
  "i",
);
function parseOne(raw: string): QuickItem | null {
  // "Dress, tights, and boots", or a line that stops at "socks and".
  let name = withoutTalk(raw.trim().replace(/^and\s+/i, ""))
    .replace(/\s+(?:and|&|\+)$/i, "")
    .replace(/^a\s+couple\s+(?:of\s+)?/i, "2 ")
    .replace(/^a\s+dozen\s+/i, "12 ")
    .replace(/^a\s+few\s+/i, "")
    // "My two sweaters".
    .replace(ARTICLE, "");
  let quantity = 1;
  // "3 socks", "three socks", "3x socks", "socks x3" and "socks ×3" all mean three.
  const leading = name.match(/^(\d{1,2})\s*[x×]?\s+(.+)$/i);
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

/** After "and", one of these starts a thing of its own. */
const STARTS = new RegExp(
  `^\\s*(?:an?|my|our|some|another|\\d{1,2}|${Object.keys(NUMBER_WORDS).join("|")})\\s`,
  "i",
);
/** "A red and a blue sweater" is not a red. */
const LOOKS =
  /^(?:black|white|red|blue|navy|green|pink|purple|yellow|orange|brown|beige|tan|gray|grey|gold|silver|cream|big|small|long|short|warm|light|dark|thick|thin)$/i;

/** "Phone and laptop charger" is about two chargers, not about a phone. */
function shareAnEnd(one: string, other: string): boolean {
  const words = other.split(/\s+/);
  if (words.length < 2) return false;
  return (
    DESCRIBES.test(one) ||
    (isKnownName(other) && isKnownName(`${one} ${words.at(-1)}`))
  );
}

/** Whether "and" stands between two things, or inside the name of one. */
function areTwo(left: string, right: string, stillTyping: boolean): boolean {
  const one = parseOne(left)?.name;
  const other = parseOne(right)?.name;
  // "The book for Mom and two hats": the number starts something new.
  if (one && other && STARTS.test(right) && !LOOKS.test(one)) {
    if (isKnownThing(one) || isKnownThing(other)) return true;
  }
  if (!one || ABOUT.test(one) || !isKnownThing(one)) return false;
  if (!other) return stillTyping;
  if (ABOUT.test(other) || shareAnEnd(one, other)) return false;
  return stillTyping || isKnownThing(other);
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
    if (areTwo(left, right, stillTyping && to >= rest.length)) {
      things.push(right);
      from = to;
    } else {
      things[things.length - 1] = left + rest[from] + rest[from + 1];
      from += 2;
    }
  }
  return things;
}

/**
 * Puts a comma wherever the next thing starts on a line that was spoken, and
 * for every "and" between two things the list knows: "socks and
 * phone charger" are two, "salt and pepper" and "a black and white scarf" are
 * one. While it is typed, what comes after the last one need not be known yet.
 */
export function withCommas(line: string, stillTyping = false): string {
  const pieces = partSpoken(line).split(/([,;\n]+)/);
  return pieces
    .map((piece, at) =>
      partAtAnd(piece, stillTyping && at === pieces.length - 1).join(", "),
    )
    .join("");
}

/**
 * Turns whatever was typed into the add box into items. One line can hold
 * several, separated by commas, semicolons, new lines, or "and", or just said
 * one after the other: "3 socks, charger and toothbrush" is three items.
 */
export function parseQuickAdd(input: string): QuickItem[] {
  return withCommas(input)
    .split(/[,;\n]+/)
    .map(parseOne)
    .filter((item): item is QuickItem => item !== null);
}
