/** Finds a street address in a typed line, and keeps it out of the name. */

const NOT_A_DAY =
  "(?!(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]{0,6}\\b)";
/** A word of a street's or a town's name: "Mountain", "St.", "O'Hare". */
const WORD = `${NOT_A_DAY}[A-Z][\\p{L}'’-]*\\.?`;
/** What only a street is called. The town may follow without a comma. */
const STREET =
  "(?:St|Street|Ave|Avenue|Rd|Road|Blvd|Boulevard|Dr|Ln|Lane|Hwy|Highway|Pkwy|Parkway|Tpke|Turnpike)\\b\\.?";
/** What a café on it may be called too: "Union Square Cafe". */
const OR_NAME = `(?:Drive|Way|Ct|Court|Pl|Place|Plaza|Sq|Square|Ter|Terrace|Cir|Circle|Trl|Trail|Pike|Alley|Row|Broadway)\\b\\.?(?!\\s+${WORD})`;
const COMPASS = "(?:\\s+(?:N|S|E|W|NE|NW|SE|SW)\\b\\.?)?";
const NUMBERED = "(?:Route|Rte|Rt|Highway|Hwy|US|VT|NH|NY|ME|MA)\\.?[\\s-]\\d+";
const UNIT = "(?:,?\\s+(?:#|(?:Suite|Ste|Unit|Apt|Floor|Fl)\\.?\\s)\\s?\\w+)?";
const ZIP = "(?:\\s+\\d{5}(?:-\\d{4})?\\b)?";
const TOWN = `(?:${WORD}(?:\\s+${WORD}){0,3}${ZIP})`;

/**
 * Written with capitals, as addresses are when they are copied: "2 hour
 * drive" and "5 course dinner" are none.
 */
const ADDRESS = new RegExp(
  `(?:(?:^|[\\s,(])(?:at|on|in|to|@))?(?:^|[\\s,(]+)(\\d{1,5}[A-Z]?\\s+(?:${NUMBERED}|(?:(?:${WORD}|\\d{1,3}(?:st|nd|rd|th))\\s+){0,4}?(?:${STREET}${COMPASS}${UNIT}(?:\\s+${TOWN})?|${OR_NAME}${UNIT}))(?:,\\s*${TOWN})*)\\)?`,
  "u",
);

/**
 * "Dinner at Doc Ponds, 294 Mountain Rd, Stowe 7pm" is Dinner at Doc Ponds at
 * 7, with its address. Null when the line has none, or nothing else.
 */
export function readAddress(
  text: string,
): { rest: string; address: string } | null {
  const match = text.match(ADDRESS);
  if (!match) return null;
  const rest = text
    .replace(match[0], " ")
    .replace(/\s+/g, " ")
    .replace(/ (?=[,;])/g, "")
    .replace(/^[\s,]+|[\s,]+$/g, "");
  // From one street to another is a way there, and not a place.
  const isOne = /\p{L}/u.test(rest) && !ADDRESS.test(rest);
  return isOne ? { rest, address: match[1].trim() } : null;
}
