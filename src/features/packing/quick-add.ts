import { isKnownName, isKnownThing } from "./words";

export type QuickItem = { name: string; quantity: number };

const MAX_QUANTITY = 99;

/** "two scarves" means two. */
const NUMBER_WORDS: Record<string, number> = {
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
const WORDED = new RegExp(
  `^(${Object.keys(NUMBER_WORDS).join("|")})\\s+(.+)$`,
  "i",
);

function parseOne(raw: string): QuickItem | null {
  // "Dress, tights, and boots", or a line that stops at "socks and".
  let name = raw
    .trim()
    .replace(/^and\s+/i, "")
    .replace(/\s+(?:and|&|\+)$/i, "");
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
  name = name
    .trim()
    .replace(/^(?:a\s+)?pairs?\s+of\s+/i, "")
    .replace(/^(?:an?|my|some)\s+/i, "")
    .slice(0, 120);
  if (!name) return null;
  return {
    name: name[0].toUpperCase() + name.slice(1),
    quantity: Math.min(Math.max(quantity, 1), MAX_QUANTITY),
  };
}

const AND = /(\s+(?:and|&|\+)\s+)/i;
/** What follows one of these is about the thing, or about both of them. */
const ABOUT = /\s(?:for|with|from|in|of)\s/i;
/** Known by themselves, and in front of another word they only describe it. */
const DESCRIBES =
  /^(?:ski|snowboard|allergy|prescription|motion sickness|nausea|long sleeve|short sleeve|thermal|workout)$/i;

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
  if (!one || ABOUT.test(one) || !isKnownThing(one)) return false;
  const other = parseOne(right)?.name;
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
 * Puts a comma for every "and" between two things the list knows: "socks and
 * phone charger" are two, "salt and pepper" and "a black and white scarf" are
 * one. While it is typed, what comes after the last one need not be known yet.
 */
export function withCommas(line: string, stillTyping = false): string {
  const pieces = line.split(/([,;\n]+)/);
  return pieces
    .map((piece, at) =>
      partAtAnd(piece, stillTyping && at === pieces.length - 1).join(", "),
    )
    .join("");
}

/**
 * Turns whatever was typed into the add box into items. One line can hold
 * several, separated by commas, semicolons, new lines, or "and":
 * "3 socks, charger and toothbrush" is three items.
 */
export function parseQuickAdd(input: string): QuickItem[] {
  return withCommas(input)
    .split(/[,;\n]+/)
    .map(parseOne)
    .filter((item): item is QuickItem => item !== null);
}
