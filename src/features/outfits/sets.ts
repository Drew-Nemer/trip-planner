// What is bought as one and worn as several: a suit, a skirt set, pajamas with
// a top and pants. Typed once, it becomes its pieces, so each can be worn,
// packed and changed on its own.

import { parseQuickAdd } from "@/features/packing/quick-add";

// "Suit jacket" is one piece already, and a "suit bag" isn't worn.
const NOT_ITS_PART =
  "(?! (?:jacket|coat|vest|waistcoat|shirt|pants|trousers|skirt|shoes|tie|bag|carrier|cover|case|hanger))";
const suit = (kinds: string) =>
  new RegExp(`\\b(?:${kinds})[- ]?suits?\\b${NOT_ITS_PART}`, "i");
// These are one piece from top to bottom.
const PLAIN_SUIT = new RegExp(
  `(?<!\\b(?:swim|swimming|bathing|jump|snow|ski|wet|dry|cat|body|play|boiler|flight|birthday)[- ])\\bsuits?\\b${NOT_ITS_PART}`,
  "i",
);
const set = (kinds: string) =>
  new RegExp(`\\b(?:${kinds})[- ](?:co-?ord|sets?)\\b`, "i");

/** The words that name the whole, and what stands there for each piece. */
const WHOLES: [RegExp, string[]][] = [
  [
    /\b(?:three|3)[- ]?piece (?:suit|tux(?:edo)?)\b/i,
    ["suit jacket", "waistcoat", "suit trousers"],
  ],
  [suit("skirt"), ["suit jacket", "suit skirt"]],
  [suit("track"), ["track jacket", "track pants"]],
  [suit("sweat"), ["sweatshirt", "sweatpants"]],
  [suit("pants?|trouser"), ["suit jacket", "suit trousers"]],
  [
    /\btux(?:edo)?s?\b(?! (?:jacket|shirt|pants|trousers|shoes|vest))/i,
    ["tuxedo jacket", "tuxedo trousers"],
  ],
  [PLAIN_SUIT, ["suit jacket", "suit trousers"]],
  [/\btwin[- ]?sets?\b/i, ["knit top", "cardigan"]],
  [set("short(?:s|ie)? (?:pajama|pyjama|pj)"), ["pajama top", "pajama shorts"]],
  [set("pajama|pyjama|pj|sleep(?:wear)?"), ["pajama top", "pajama pants"]],
  [set("lounge(?:wear)?"), ["lounge top", "lounge pants"]],
  [set("sweat"), ["sweatshirt", "sweatpants"]],
  [set("track"), ["track jacket", "track pants"]],
  [
    set("workout|gym|yoga|active(?:wear)?|sports?|running"),
    ["sports bra", "leggings"],
  ],
  [
    set("bra|lingerie|underwear|bra and (?:panty|panties|briefs?)"),
    ["bra", "briefs"],
  ],
  [set("skirt"), ["top", "skirt"]],
  [set("shorts?"), ["top", "shorts"]],
  [set("trouser|pants?"), ["top", "trousers"]],
  [set("matching|two[- ]piece|co-?ord"), ["matching top", "matching pants"]],
];

/**
 * The pieces a name stands for: "Navy pinstripe suit" is a jacket and
 * trousers, "Pink satin pajama set" a top and pants. Anything else is itself.
 */
export function apart(name: string): string[] {
  const whole = WHOLES.find(([words]) => words.test(name));
  if (!whole) return [name];
  const [words, pieces] = whole;
  return pieces.map((piece) => {
    const called = name.replace(words, piece).replace(/\s+/g, " ").trim();
    return called[0].toUpperCase() + called.slice(1);
  });
}

/**
 * Every piece in what was typed: "navy suit, white tee, boots" is four. What
 * is called that in her closet already stays as it is there.
 */
export function typedPieces(
  text: string,
  closet: { name: string }[],
): string[] {
  const has = new Set(closet.map(({ name }) => name.toLowerCase()));
  return parseQuickAdd(text).flatMap(({ name }) =>
    has.has(name.toLowerCase()) ? [name] : apart(name),
  );
}
