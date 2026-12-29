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
  let name = raw.trim();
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
    .slice(0, 120);
  if (!name) return null;
  return {
    name: name[0].toUpperCase() + name.slice(1),
    quantity: Math.min(Math.max(quantity, 1), MAX_QUANTITY),
  };
}

/**
 * Turns whatever was typed into the add box into items. One line can hold
 * several, separated by commas, semicolons or new lines:
 * "3 socks, charger, toothbrush" is three items.
 */
export function parseQuickAdd(input: string): QuickItem[] {
  return input
    .split(/[,;\n]+/)
    .map(parseOne)
    .filter((item): item is QuickItem => item !== null);
}
