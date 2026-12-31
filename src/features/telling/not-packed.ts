/**
 * "Leave the kite out for the morning", "pack the kite last". It comes along,
 * and she still needs it, so it isn't in the bag yet. Heard as left at home it
 * would come off the list, and that is the one thing they'd be missing.
 */
import { isKnownThing } from "@/features/packing/words";
import { type SaidSo, STARTS, type Turned, turnedBy } from "./turned";

const DAY =
  "(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tonight|tomorrow)";
const PART = "(?:morning|afternoon|evening|night)";
const WHEN = `(?:${DAY}(?: ${PART})?|(?:the |this )?${PART}|(?:the )?(?:drive|ride|flight|train|car|road|way)(?: (?:up|down|there|over))?|the (?:last minute|(?:very )?end))`;
const SOMEBODY =
  "(?:i|we|it|they|he|she|i'm|we're|it's|they're|i'll|we'll|my|our|the)";
/** She says when she needs it, or what for. */
const NEEDED = `(?:(?:for|until|till|'?til|in|on|at) ${WHEN}|${DAY}(?: ${PART})?|(?:until|till|'?til|before|so|so that|because|'?cause|since|in case|when|while) ${SOMEBODY} [^.,;!?\\n]*?|(?:until|till|'?til|before) (?:leaving|going|breakfast|bed)|to (?:wear|use|put on|do|get|finish|style|curl|dry|charge) ?[^.,;!?\\n]*?)`;
const SAYS_NEEDED = new RegExp(NEEDED, "i");
/** "In the morning", and not "for Friday": that is when it is worn. */
const LATER = `(?:in the morning|${DAY} ${PART}|today|tonight|tomorrow|(?:right |just )?(?:until|till|'?til|before|when) (?:${SOMEBODY} [^.,;!?\\n]*?|leaving|going|breakfast|bed|(?:${DAY} )?(?:the |this )?${PART}|${DAY}))`;
const FOR_NOW = "(?:for (?:now|later|the time being)|here|there|still|please)";
/** What is said after "out", and is no part of what the thing is called. */
export const FOR_LATER = `(?:,? (?:${FOR_NOW}|${NEEDED})){1,3}`;

const ENDS = "(?=\\s*(?:[.,;!?\\n]|$)|\\s+(?:and|but|then|so|also|plus)\\b)";
const LEAVES = "(?:leave|leaving|left|keep|keeping|kept)";
const OUT =
  "out(?: of (?:the|my|our) (?:\\w+ )?(?:bag|suitcase|case)s?|(?! of\\b))";
const SOME = "((?:(?!\\bout\\b)[^.;!?\\n])+?)";
const said = (words: string) => new RegExp(`${STARTS}${words}`, "gi");

const BETWEEN = /\s*,\s*(?:and\s+)?|\s+and\s+/i;
/** "The bags" are not one more thing, and neither is "all of it". */
const NO_THING =
  /\b(?:bags?|suitcases?|luggage|things|stuff|everything|rest|all|it|them|that|this|those|these|one|ones)$/i;
/** Short, and with no word in it that a thing isn't called by. */
const COULD_BE =
  /^(?!.*\b(?:at|to|for|in|on|and|or|we|i|is|are|out|up|kids?|dogs?|cats?|door|lights?|time|room)\b)(?:the|my|our|her|his)(?: [\p{L}'-]+){1,4}$/iu;

/** "A sweater" is one more to bring, and "the sweater" is known. */
const ANY = /^(?:an?|some|more|another|\d+|two|three|four|five)\b/i;

const bare = (name: string) => name.replace(/^(?:the|my|our|an?)\s+/i, "");
const areKnown = (things: string) =>
  things
    .trim()
    .split(BETWEEN)
    .every((name) => isKnownThing(bare(name)));

/** "I haven't packed the kite yet", where all that is named can be packed. */
function notPacked(things: string, isForLater = false): string | null {
  const names = things.trim().split(BETWEEN);
  const isThing = (name: string) => isKnownThing(bare(name));
  if (names.some((name) => NO_THING.test(name))) return null;
  if (!names.every((name) => isThing(name) || COULD_BE.test(name))) return null;
  // A thing nobody knows could be a plan as well, unless it is for later.
  return names.some(isThing) || isForLater
    ? `I haven't packed ${things.trim()} yet`
    : null;
}

const WAYS: SaidSo[] = [
  [
    said(`${LEAVES} ${SOME} ${OUT}(${FOR_LATER})?${ENDS}`),
    (things, later = "") => notPacked(things, SAYS_NEEDED.test(later)),
  ],
  [
    said(
      `${LEAVES} out (?!of\\b)${SOME}(${FOR_LATER})?(?=\\s*(?:[.;!?\\n]|$))`,
    ),
    (things, later = "") => notPacked(things, SAYS_NEEDED.test(later)),
  ],
  [
    said(
      `(?:set|setting|put|putting) ${SOME} aside(?:,? (?:${FOR_NOW}|${NEEDED})){1,3}${ENDS}`,
    ),
    (things) => notPacked(things),
  ],
  // "The wig stays out", and "wig out for the morning" as a phone hears it.
  [
    said(
      `${SOME} (?:stays?|staying|(?:needs?|has|have) to stay|(?:is|are) staying) out(?:${FOR_LATER})?${ENDS}`,
    ),
    (things) => (areKnown(things) ? notPacked(things) : null),
  ],
  [
    said(
      `${SOME} out (?:for|until|till|'?til) (?:${WHEN}|${SOMEBODY} [^.,;!?\\n]*?)${ENDS}`,
    ),
    (things) => (areKnown(things) ? notPacked(things) : null),
  ],
  [
    said(
      `pack(?:ing)? ${SOME} (?:last|later|at the (?:very )?end|${LATER})${ENDS}`,
    ),
    (things) => (ANY.test(things) ? null : notPacked(things)),
  ],
  [
    said(
      `(?:don't|do not|not) pack(?:ing)? ${SOME} (?:yet|${FOR_NOW}|${LATER})${ENDS}`,
    ),
    (things) => notPacked(things),
  ],
  [
    said(`(?:still )?need ${SOME} ${LATER}${ENDS}`),
    (things) => (ANY.test(things) ? null : notPacked(things)),
  ],
];

/** "Everything but the kite" is heard as a whole, with what it leaves out. */
const HAS_ALL = /\b(?:everything|all of it|the rest|all packed)\b/i;

/** What stays out for now, as what isn't packed yet. */
export const withNotPacked = (text: string): Turned =>
  HAS_ALL.test(text) ? { plain: text, turns: [] } : turnedBy(text, WAYS);
