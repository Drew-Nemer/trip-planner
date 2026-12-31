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

/** "I need it in the morning", said of what was named just before it. */
const NEEDS_IT = `(?:i|we|she|he|they|you)(?:'ll|'m|'re| will| am| are| might| may| have| want| still| also)*(?: going to| gonna| to)?(?: still)? (?:need|use|wear|want|using|wearing|needing)(?: to (?:use|wear|have))? (?:it|them|that|those|this|these|one)\\b`;
const BECAUSE = `(?:,? (?:and |so |as |but |because |since |'?cause )?${NEEDS_IT}[^.,;!?\\n]*)`;
const NEEDS = new RegExp(`\\b${NEEDS_IT}`, "i");

const ENDS = "(?=\\s*(?:[.,;!?\\n]|$)|\\s+(?:and|but|then|so|also|plus)\\b)";
const LEAVES = "(?:leave|leaving|left|keep|keeping|kept)";
const OUT =
  "out(?: of (?:the|my|our) (?:\\w+ )?(?:bag|suitcase|case)s?|(?! of\\b))";
const SOME = "((?:(?!\\bout\\b)[^.;!?\\n])+?)";
/** One of them, right before what is said of it. */
const ONE = "((?:(?!\\bout\\b)[^.,;!?\\n])+?)";
const said = (words: string) => new RegExp(`${STARTS}${words}`, "gi");

const BETWEEN = /\s*,\s*(?:and\s+)?|\s+(?:and|n?or)\s+/i;
/** "The bags" are not one more thing, and neither is "all of it". */
const NO_THING =
  /\b(?:bags?|suitcases?|luggage|things|stuff|everything|rest|all|it|them|that|this|those|these|one|ones)$/i;
/** A makeup bag goes in a bag itself. */
const IS_FILLED =
  /\b(?:make-?up|cosmetics?|toiletry|jewelry|laundry|medicine|pill|snack|lunch|diaper|camera|gift|beach|shoe) bags?$/i;
/** Short, and with no word in it that a thing isn't called by. */
const COULD_BE =
  /^(?!.*\b(?:at|to|for|in|on|and|or|we|i|is|are|out|up|kids?|dogs?|cats?|door|lights?|time|room)\b)(?:the|my|our|her|his)(?: [\p{L}'-]+){1,4}$/iu;

/** "A sweater" is one more to bring, and "the sweater" is known. */
const ANY = /^(?:an?|some|more|another|\d+|two|three|four|five)\b/i;

/** "Take the skis out for the afternoon" is something to do. */
const IS_DONE =
  /^(?:take|taking|took|get|getting|got|pull|bring|put|go|going|head|drive|let|have|keep|leave|hang|eat|stay)\b/i;

const bare = (name: string) => name.replace(/^(?:the|my|our|an?)\s+/i, "");
const areKnown = (things: string) =>
  !IS_DONE.test(things.trim()) &&
  things
    .trim()
    .split(BETWEEN)
    .every((name) => isKnownThing(bare(name)));

/** "I haven't packed the kite yet", where all that is named can be packed. */
function notPacked(told: string, isForLater = false): string | null {
  const things = told.trim().replace(/\s+n?or\s+/gi, " and ");
  const names = things.split(BETWEEN);
  const isThing = (name: string) => isKnownThing(bare(name));
  const isNone = (name: string) => NO_THING.test(name) && !IS_FILLED.test(name);
  if (names.some(isNone)) return null;
  if (!names.every((name) => isThing(name) || COULD_BE.test(name))) return null;
  // A thing nobody knows could be a plan as well, unless it is for later.
  return names.some(isThing) || isForLater
    ? `I haven't packed ${things} yet`
    : null;
}

const ifKnown = (things: string) =>
  areKnown(things) ? notPacked(things) : null;

const STAYS =
  "(?:stays?|staying|(?:needs?|has|have) to stay|(?:is|are) staying)";
const UNTIL = `(?:for|until|till|'?til) (?:${WHEN}|${SOMEBODY} [^.,;!?\\n]*?)`;
const TAKEN_OUT = `${SOME} (?:back |right )?out(?: again)?(?: of (?:the|my|our) (?:\\w+ )?(?:bag|suitcase|case)s?)?(?: again)?`;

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
  ...[SOME, ONE].flatMap((some): SaidSo[] => [
    [said(`${some} ${STAYS} out(?:${FOR_LATER})?${ENDS}`), ifKnown],
    [said(`${some} out ${UNTIL}${ENDS}`), ifKnown],
  ]),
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
  // "I took the wig back out, I need it tonight."
  [
    said(
      `(?:tak(?:e|ing)|took|pull(?:ed|ing)?|get(?:ting)?|got) ${TAKEN_OUT}${BECAUSE}${ENDS}`,
    ),
    ifKnown,
  ],
  [
    said(
      `(?:took|taken|pulled|got) ${TAKEN_OUT} (?:${UNTIL}|to (?:use|wear)(?: (?:it|them|tonight|tomorrow))*)${ENDS}`,
    ),
    ifKnown,
  ],
  // "Don't pack the wig, I need it tonight", "not the wig, I'll wear it".
  [
    said(
      `(?:don't|do not|not|didn't|haven't)(?: (?:pack|put)(?:ed|ting|ing)?)? ${SOME}(?: (?:in|away))?(?: yet)?${BECAUSE}${ENDS}`,
    ),
    ifKnown,
  ],
  [
    said(`(?:still )?need ${SOME} ${LATER}${ENDS}`),
    (things) => (ANY.test(things) ? null : notPacked(things)),
  ],
];

const AT_HOME = /\b(?:home|house|behind)\b/i;
const NOT_BROUGHT =
  /\b(?:not|never|won't|don't|without)\b(?: \S+){0,3}? (?:bring|tak|need)/i;
const NOT_YET = /\byet\b|\b(?:until|till)\b|\bstill (?:need|us|wear)/i;
const TOLD_WHEN = new RegExp(
  `\\b(?:for|until|till|in) ${WHEN}|\\b(?:tonight|tomorrow|last minute|later)\\b`,
  "i",
);
/** She has a use for it before they go: whatever is said, it comes along. */
export const isForLater = (said: string) =>
  !AT_HOME.test(said) &&
  (NOT_YET.test(said) ||
    NEEDS.test(said) ||
    (!NOT_BROUGHT.test(said) && TOLD_WHEN.test(said)));

const REASON_NEXT = new RegExp(`^${BECAUSE}`, "i");
const SOON = new RegExp(`^[.;]?\\s+${NEEDS_IT}`, "i");
/** What a reader kept of a sentence, with "I need it tonight" after it. */
export function withItsReason(said: string, text: string): string {
  const words = said.replace(/[.,;!?\s]+$/, "");
  const at = text.toLowerCase().indexOf(words.toLowerCase());
  const after = at < 0 ? "" : text.slice(at + words.length);
  const [why = ""] = after.match(REASON_NEXT) ?? after.match(SOON) ?? [];
  return `${words}${why}`;
}

const NOT_IN_YET = "(?:haven't|have not|hasn't|didn't|did not|not)";
const PACKED = "(?: yet)? pack(?:ed)?";
/** What a sentence is about, up to where it goes on with something else. */
const NAMED =
  "\\b((?:(?!\\b(?:i|we|it|is|are|but|out|put|pack|packed)\\b)[^.;!?\\n])+?)";
const GOES_ON =
  "(?=\\s*(?:[.;!?\\n]|$)|,?\\s+(?:but|then|so|because|for|until|till|put|pack|packed|i|we|no|wait|actually|oops|sorry)\\b|\\s+and (?:i|we|the rest)\\b)";
const NOT_IN = [
  `\\b${NOT_IN_YET}${PACKED} ${NAMED}(?: yet\\b|${GOES_ON})`,
  `${NAMED},? (?:i|we) ${NOT_IN_YET}${PACKED} (?:it|them|that|those)\\b`,
  `${NAMED} (?:is|are)(?:n't| not)(?: \\w+)? packed\\b`,
  `\\b${LEAVES} ${NAMED} out\\b`,
  `\\b${LEAVES} out (?!of\\b)${NAMED}(?:${FOR_LATER})?${GOES_ON}`,
  `${NAMED} ${STAYS} out\\b`,
].map((words) => new RegExp(words, "gi"));
/** "I packed the wig, the boots aren't": the wig belongs to what is before. */
const OF_ANOTHER = /\b(?:pack|packed|put|puts|took|take|got)\s*$/i;
/** "Don't leave the wig out." */
const DONT = /(?:\bnot|n't|\bnever)\s*$/i;
/** "No wait, I did pack it", said after that. */
const PACKED_AFTER_ALL = /\b(?:no|wait|actually|oops|sorry)\b.*\bpack/i;
const SAYS_PACKED = /\bpacked\b/i;

/** What these words say isn't in a bag, each as it was named. */
const outIn = (said: string): string[] =>
  AT_HOME.test(said)
    ? []
    : NOT_IN.flatMap((words) =>
        [...said.matchAll(words)].flatMap((found) => {
          const before = said.slice(0, found.index);
          const after = said.slice(found.index + found[0].length);
          if (DONT.test(before) || PACKED_AFTER_ALL.test(after)) return [];
          const names = found[1];
          return OF_ANOTHER.test(before)
            ? names.split(BETWEEN).slice(-1)
            : [names];
        }),
      );

/**
 * What she says isn't in, where a reader heard one thing in `said`. The reader
 * may have kept only its name, and then the whole sentence tells.
 */
export function saidToBeOut(said: string, text: string): string[] {
  const out = outIn(said);
  if (out.length > 0 || SAYS_PACKED.test(said)) return out;
  const at = text.toLowerCase().indexOf(said.toLowerCase());
  if (at < 0) return outIn(text);
  const before = text
    .slice(0, at)
    .split(/[.;!?\n]/)
    .at(-1);
  const after = text.slice(at + said.length).split(/[.;!?\n]/)[0];
  return outIn(`${before}${said}${after}`);
}

/** "Everything but the kite" is heard as a whole, with what it leaves out. */
const HAS_ALL = /\b(?:everything|all of it|the rest|all packed)\b/i;

/** "I packed the wig but not the boots": they aren't in, and still come. */
const PACKED_BUT = /\bpacked\b[^.;!?\n]*\bbut not\b/i;
const BUT_NOT: SaidSo = [
  said(`not ${SOME}(?: yet)?(?=\\s*(?:[.;!?\\n]|$))`),
  ifKnown,
];

/** What stays out for now, as what isn't packed yet. */
export function withNotPacked(text: string): Turned {
  if (HAS_ALL.test(text)) return { plain: text, turns: [] };
  return turnedBy(text, PACKED_BUT.test(text) ? [...WAYS, BUT_NOT] : WAYS);
}
