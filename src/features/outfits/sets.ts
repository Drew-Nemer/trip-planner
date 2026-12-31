// What is bought as one and worn as several: a suit, a skirt set, pajamas with
// a top and pants. Typed once, it becomes its pieces, so each can be worn,
// packed and changed on its own.

import { parseQuickAdd, type QuickItem } from "@/features/packing/quick-add";
import { slotByName } from "./garments";
import { listKey } from "./typed";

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

// "Dress with heels", "turtleneck under my cardigan", "leggings plus a hoodie".
const JOINT =
  /\s+(?:(?:(?:paired|worn|matched|together|along)\s+)?with|over|under(?:neath)?|on\s+top\s+of|tucked\s+into|plus|(?:and\s+)?then)\s+/gi;
const NEXT = /\s(?:and|&|\+)\s/i;
/** Part of a piece, also where it shares its word with one: "a tie waist". */
const DETAIL =
  /(?:^(?:an?|the|its)?\s*(?:belt|bows?)|built[- ]in .*|\b(?:neck|waist|sleeves?|front|back|lining|trim|print|cut|collar|hem|loops?|cups?|straps?|buttons?|details?|clasp|buckles?|pockets?|laces?|zip(?:per)?|hood))$/i;
/** Packed too, unlike "my hair up" and "red nails". */
const PUT_ON =
  /\b(?:lipstick|lip gloss|mascara|eyeliner|eye ?shadow|blush|wig)$/i;

/** Whether two are named here, and not one with what is on it. */
function areTwoPieces(one: string, other: string): boolean {
  const left = slotByName(one);
  const right = slotByName(other) ?? (PUT_ON.test(other) ? "beauty" : null);
  if (!left || !right || DETAIL.test(other)) return false;
  // "A dress with a full skirt" is only a dress.
  if (left === "dress" && /\b(?:top|skirt)$/i.test(other)) return false;
  // "Boots with heels" are one pair.
  return left !== right || left === "accessory";
}

/** A comma wherever two pieces are said to be worn together. */
export function atJoints(line: string): string {
  let said = "";
  let from = 0;
  for (const joint of line.matchAll(JOINT)) {
    const left = line.slice(from, joint.index);
    const after = line.slice(joint.index + joint[0].length);
    const [right] = after.split(JOINT)[0].split(NEXT);
    if (!areTwoPieces(left, right.trim())) continue;
    said += `${left}, `;
    from = joint.index + joint[0].length;
  }
  return said + line.slice(from);
}

/** "For dinner I'm wearing the red dress" is about the dress. */
const WEARING =
  /^.*?\b(?:i|we|she)(?:['’](?:m|ll|re|d|s))?(?:\s+(?:am|are|is|will|would|want|to|going|gonna|be|might|could|should|just|also|probably))*\s+wear(?:ing)?\s+/i;
/** "Can I bring the green boots". */
const BRINGING =
  /^\s*(?:(?:(?:can|could|should|may) (?:i|we)|let(?:['’]?s| me| us)|i(?: want|['’]d like) to) (?:bring|wear|pack|add|try(?: on)?|put on|do|get|have|go with)|i(?: want| need|['’]d like)|(?:please )?(?:add|put on|throw (?:on|in)|(?:put|throw|try(?: on)?)(?=\s+(?:an?|the|my|some)\s)|wear))\s+/i;
/** "Swap the jeans for black pants", "change into the uggs". */
const INSTEAD =
  /^\s*(?:(?:swap|replace|switch|exchange|trade)\s+.+?\s+(?:for|with|to)|change\s+(?!of\b).+?\s+to|(?:change|switch|swap)\s+(?:in)?to)\s+/i;
/** "The uggs instead of the boots". */
const INSTEAD_OF = /\s+instead(?:\s+of\s+.+)?$/i;
/** "The scarf in there too", "a belt on it". */
const THERE =
  /\s+(?:(?:to put )?(?:in|on) (?:there|it)|(?:to|with) it)(?:\s+(?:too|also|as well))?[\s.!?]*$/i;
export const withoutWearing = (said: string) =>
  said
    .replace(WEARING, (talk) => (slotByName(talk) ? talk : ""))
    .replace(BRINGING, "")
    .replace(INSTEAD, "")
    .replace(INSTEAD_OF, "")
    .replace(THERE, "");

/**
 * Every piece in what was typed or said: "navy suit, white tee with boots" is
 * four. What is `known` by its name already stays as it is called.
 */
export function piecesSaid(
  text: string,
  known: (name: string) => boolean,
): QuickItem[] {
  return text
    .split(/[,;\n]+/)
    .flatMap((stretch) => {
      const [whole, ...more] = parseQuickAdd(stretch);
      return whole && more.length === 0 && known(whole.name)
        ? [whole]
        : parseQuickAdd(atJoints(withoutWearing(stretch)));
    })
    .flatMap((piece) =>
      known(piece.name)
        ? [piece]
        : apart(piece.name).map((name) => ({ ...piece, name })),
    );
}

/** The names of those, with what is in her closet staying as it is there. */
export function typedPieces(
  text: string,
  closet: { name: string }[],
): string[] {
  const has = new Set(closet.map(({ name }) => listKey(name)));
  return piecesSaid(text, (name) => has.has(listKey(name))).map(
    ({ name }) => name,
  );
}
