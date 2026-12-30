/**
 * What is said right after a thing and is about it: "It's a gift for Mom",
 * "get one for Dad too". By itself neither says which thing that is.
 */
import type { Meaning, Meant } from "./meant";

const WHOM =
  "(?:my |our )?[\\p{L}'-]+(?: (?:and|&) (?:my |our )?[\\p{L}'-]+)?(?=[.,;!\\n]|$)";
const IT_IS_FOR = new RegExp(
  `(?:[.,;!]\\s*|\\s+(?:and |because )?)(?:this one|that one|this|that|it|they|these|those)(?:'s| is| are|'re)(?: going to be| gonna be)?(?: (?:a |an |the )?(?:gifts?|presents?|souvenirs?))? (for ${WHOM})`,
  "giu",
);
/** Something was named before it, and not only told: "we land at 3". */
const NAMES_A_THING =
  /\b(?:buy|buying|bought|get|getting|got|found|find|pick(?:ed|ing)? up|grab(?:bed)?|bring(?:ing)?|pack(?:ed|ing)?|a|an|some|the|my)\s+\S+[^.;!\n]*$/i;

/** "A scarf. This is a gift for Mom." is a scarf for Mom. */
export const withItsPerson = (text: string) =>
  text
    .replace(/[’‘]/g, "'")
    .replace(IT_IS_FOR, (all, whom: string, at: number, whole: string) => {
      const before = whole.slice(0, at);
      const isKnown = /\sfor \S+$/i.test(before);
      return NAMES_A_THING.test(before) && !isKnown ? ` ${whom}` : all;
    });

const PUT = "(?:put|putting|stick|throw|toss|place)";
const IN_BAG = "in(?:to|side)? (?:the|my|our|her|his) ";
const PUT_THEM = new RegExp(
  `(?:,|\\s)\\s*(?:and\\s+)?(?:then\\s+)?${PUT} (?:them|it|those|these|that|this)(?: all| both)? (?=${IN_BAG})`,
  "gi",
);
/** "My skates and a hat, put them in the tote": no word before it says to. */
const ONLY_NAMED = new RegExp(
  `(^|[.;!\\n]\\s*)((?:my|our|the|an?|some) [^.;!\\n]+?)${PUT_THEM.source}`,
  "gi",
);
const PUT_MORE = new RegExp(
  `(?:,|\\s)\\s*and\\s+(?:then\\s+)?(?=${PUT} [^.;!\\n]+? ${IN_BAG})`,
  "gi",
);

/**
 * "Pack my skates and put them in the tote" is one thing in one bag, and
 * "socks and put the boots in the tote" is two things told.
 */
export const withItsBag = (text: string) =>
  text
    .replace(ONLY_NAMED, "$1put $2 ")
    .replace(PUT_THEM, " ")
    .replace(PUT_MORE, ". ");

const ONE =
  /^(?:(?:buy|get|find|grab|pick up)\s+)?(?:(?:an?)?other one|one more|one|the same|two|three|ones|some more|more)(?: (?:too|also|as well))?(?: (for .+?))?(?: (?:too|also|as well))?$/i;
const ONLY_FOR = /^(for .+?)(?: (?:too|also|as well))?$/i;
const ON_A_LIST = /^(?:get|pack)$/;

/** The thing alone, without who it is for. */
const bare = (things: string) =>
  things
    .split(/\s*,\s*|\s+and\s+(?=(?:an?|some)\s)/i)
    .at(-1)
    ?.replace(/\sfor .+$/i, "")
    .trim() ?? things;

const thingsIn = (one: Meaning | undefined) =>
  one && (one.do === "get" || one.do === "pack") ? one.things : null;

/** "Buy a magnet. Get one for Dad too." is a magnet for Dad as well. */
export function withWhatOneIs(told: Meant[]): Meant[] {
  let last: { thing: string; as: Meaning } | null = null;
  return told.map((one) => {
    const [first] = one.may;
    const words =
      thingsIn(first) ??
      (first?.do === "todo" || first?.do === "plan" ? first.line : null) ??
      (one.may.length === 0 && !one.isQuestion ? one.said : null);
    const [, whom] = words?.match(ONE) ?? words?.match(ONLY_FOR) ?? [];
    const isOne = words !== null && (ONE.test(words) || Boolean(whom));
    if (last && isOne) {
      const things = [last.thing, whom].filter(Boolean).join(" ");
      const as = last.as as Meaning & { things: string };
      return { ...one, may: [{ ...as, things }] };
    }
    const things = thingsIn(first);
    if (first && things && ON_A_LIST.test(first.do)) {
      last = { thing: bare(things), as: first };
    }
    return one;
  });
}
