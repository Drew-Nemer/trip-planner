/**
 * "Leave the kite out for the morning", "pack the kite last". It comes along,
 * and she still needs it, so it isn't in the bag yet. Heard as left at home it
 * would come off the list, and that is the one thing they'd be missing.
 */
import {
  isDescribedName,
  isKnownName,
  isKnownThing,
} from "@/features/packing/words";
import {
  ASKS,
  type SaidSo,
  STARTS,
  type Turn,
  type Turned,
  turnedBy,
} from "./turned";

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
const FOR_NOW =
  "(?:for (?:now|later|the time being)|(?:for|until|till) (?:then|that|after)|here|there|still|please)";
/** What is said after "out", and is no part of what the thing is called. */
export const FOR_LATER = `(?:,? (?:${FOR_NOW}|${NEEDED})){1,3}`;

/** "I need it in the morning", said of what was named just before it. */
const NEEDS_IT = `(?:(?:i|we|she|he|they|you)(?:'ll|'m|'re| will| am| are| might| may| have| want| still| also)*(?: going to| gonna| to)?(?: still)? |(?<!(?:n't|not|never|longer) )(?:still |will |might )*)(?:need|use|wear|want|using|wearing|needing)(?: to (?:use|wear|have))? (?:it|them|that|those|this|these|one)\\b`;
const BECAUSE = `(?:,? (?:and |so |as |but |because |since |'?cause )?${NEEDS_IT}[^.,;!?\\n]*)`;
const NEEDS = new RegExp(`\\b${NEEDS_IT}`, "i");

const ENDS = "(?=\\s*(?:[.,;!?\\n]|$)|\\s+(?:and|but|then|so|also|plus)\\b)";
const LEAVES = "(?:leave|leaving|left|keep|keeping|kept)";
const OUT =
  "out(?: of (?:the|my|our) (?:\\w+ )?(?:bag|suitcase|case)s?|(?! of\\b))";
/** Words that no thing is called by: something else is told there. */
const TELLS =
  "\\b(?:out|i|we|he|she|they|it|is|are|am|was|were|but|so|then|not|don't|pack|packed|packing(?! cubes?\\b)|put|puts|wear(?! (?:out|last|later|stays?)\\b)|wearing|take|taking|took|get|getting|got|leave|leaving|left|keep|keeping|kept|bring|bringing|need|have|go|going|done|finish|finished|at|with|until|till)\\b";
const WHERE_OR_WHEN = `\\b(?:in|on|for|to|from|by|${DAY})\\b`;
const named = (...no: string[]) =>
  `((?:(?!${[TELLS, ...no].join("|")})[^.;!?\\n])+?)`;
/** What is left out, right after "leave" or "pack". */
const SOME = `(?!(?:in|on|for|to|from|by)\\b)${named()}`;
export const WHAT_STAYS = named(WHERE_OR_WHEN);
const said = (words: string) => new RegExp(`${STARTS}${words}`, "gi");
/** Nothing in "the wig stays out" tells where it begins, only the sentence. */
const saidAlone = (words: string) =>
  new RegExp(
    `(^\\s*|[.;!?\\n]\\s*(?:(?:and|but|so|then)\\s+)?)(${ASKS})${words}`,
    "gi",
  );

/** Between things that are named one after another. */
export const BETWEEN = /\s*,\s*(?:and\s+)?|\s+(?:and|n?or)\s+/i;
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
const HOLDS =
  /\b(?:bag|case|box|pouch|holder|stand|cleaner|spray|cover[- ]?up)s?$/i;
/**
 * Where a second thing begins in what sounds like one name: "clogs wig" and
 * "scarf hair dryer" are two, "ski socks" and "hoop earrings" are one.
 */
function secondIn(name: string): { first: string; last: string } | null {
  if (isDescribedName(bare(name)) || HOLDS.test(name)) return null;
  const words = name.trim().split(" ");
  for (let at = words.length - 1; at > 0; at--) {
    const [, first, its = ""] =
      words
        .slice(0, at)
        .join(" ")
        .match(/^(.+?)( (?:the|my|our))?$/i) ?? [];
    const last = `${its.trim()} ${words.slice(at).join(" ")}`.trim();
    const isApart = its || /s$/i.test(first) || last.includes(" ");
    if (isApart && isKnownName(bare(last)) && isKnownThing(bare(first))) {
      return { first, last };
    }
  }
  return null;
}

const OWN = /^(?:the|my|our|her|his|an?)\s+/i;
/** Whether a thing is named somewhere in these words. */
function namesOne(words: string): boolean {
  const all = words.split(/[^\p{L}'-]+/u).filter(Boolean);
  return all.some((_, from) =>
    [1, 2, 3].some(
      (length) =>
        from + length <= all.length &&
        isKnownName(all.slice(from, from + length).join(" ")),
    ),
  );
}
/** "The wig add the boots" is more than one name, and not one of them. */
function isOneName(name: string): boolean {
  const its = name.trim().replace(OWN, "");
  const words = its.split(/\s+/);
  if (words.length > 6) return false;
  if (isDescribedName(its) || HOLDS.test(its)) return true;
  const isAnother = words.some((word) => OWN.test(`${word} `));
  return !isAnother && !namesOne(words.slice(0, -1).join(" "));
}
/** Known from its first word on: "add wig" is not what a thing is called. */
const isNamed = (name: string) =>
  isOneName(name) &&
  (isDescribedName(name.trim().replace(OWN, "")) ||
    (OWN.test(name.trim()) && isKnownThing(bare(name.trim()))));
/** "The wig and my boots", with nothing told before, between or after them. */
export const areNames = (things: string) =>
  things.trim().split(BETWEEN).every(isNamed);

/** "I haven't packed the kite yet", where all that is named can be packed. */
function notPacked(told: string, isForLater = false): string | null {
  const things = told.trim().replace(/\s+n?or\s+/gi, " and ");
  const names = things.split(BETWEEN);
  const isThing = (name: string, at: number) =>
    isNamed(name) || (at === 0 && isOneName(name) && isKnownThing(bare(name)));
  const isNone = (name: string) => NO_THING.test(name) && !IS_FILLED.test(name);
  if (names.some(isNone)) return null;
  const isUnknown = (name: string) => COULD_BE.test(name) && isOneName(name);
  if (!names.every((name, at) => isThing(name, at) || isUnknown(name))) {
    return null;
  }
  // A thing nobody knows could be a plan as well, unless it is for later.
  return names.some(isThing) || isForLater
    ? `I haven't packed ${things} yet`
    : null;
}

const areKnown = (things: string) =>
  !IS_DONE.test(things.trim()) &&
  things
    .trim()
    .split(BETWEEN)
    .every((name) => isKnownThing(bare(name)));
const ifKnown = (things: string) =>
  areKnown(things) ? notPacked(things) : null;
const ifNames = (things: string) =>
  areNames(things) ? notPacked(things) : null;

const STAYS =
  "(?:stays?|staying|(?:needs?|has|have) to stay|(?:is|are) staying)";
const UNTIL = `(?:for|until|till|'?til) (?:${WHEN}|${SOMEBODY} [^.,;!?\\n]*?)`;
const SAYS_OUT = new RegExp(`\\b(?:${STAYS} out\\b|out ${UNTIL})`, "i");
const IS_OUT = new RegExp(`^(.+?) (?:${STAYS} out\\b|out ${UNTIL}$)`, "i");
/** Told so, it comes along: "don't pack the wig" may well stay at home. */
export const saysItStaysOut = (text: string) => SAYS_OUT.test(text);
/** Whether something is named there as staying out, beside something else. */
export function hasSomeOut(things: string): boolean {
  const [, before = ""] = things.match(IS_OUT) ?? [];
  return isKnownThing(before);
}
const TAKEN_OUT = `${SOME} (?:back |right )?out(?: again)?(?: of (?:the|my|our) (?:\\w+ )?(?:bag|suitcase|case)s?)?(?: again)?`;

const WAYS: SaidSo[] = [
  [
    said(`${LEAVES} ${SOME} ${OUT}(${FOR_LATER})?(?:${BECAUSE})?${ENDS}`),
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
    saidAlone(
      `([^.;!?\\n]+?) (?:${STAYS} out(?:${FOR_LATER})?(?:${BECAUSE})?|out ${UNTIL})${ENDS}`,
    ),
    ifNames,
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

const NOT_IN_YET =
  "(?:haven't|have not|hasn't|didn't|did not|don't|do not|not)";
const PACKED = "(?: yet)? pack(?:ed)?";
/** What a sentence is about, up to where it goes on with something else. */
const NAMED =
  "\\b((?:(?!\\b(?:i|we|it|is|are|but|out|put|pack|packed|then|wear|keep|leave|not)\\b)[^.;!?\\n])+?)";
const GOES_ON =
  "(?=\\s*(?:[.;!?\\n]|$)|,?\\s+(?:but|then|so|because|for|until|till|put|pack|packed|i|we|no|wait|actually|oops|sorry)\\b|\\s+and (?:i|we|the rest)\\b)";
const NOT_IN = [
  `\\b${NOT_IN_YET}${PACKED} ${NAMED}(?: yet\\b|${GOES_ON})`,
  `${NAMED},? (?:i|we) ${NOT_IN_YET}${PACKED} (?:it|them|that|those)\\b`,
  `${NAMED} (?:is|are)(?:n't| not)(?: \\w+)? packed\\b`,
  `\\b${LEAVES} ${NAMED} out\\b`,
  `\\b${LEAVES} out (?!of\\b)${NAMED}(?:${FOR_LATER})?${GOES_ON}`,
  `${NAMED} ${STAYS} out\\b`,
  `${NAMED} out ${UNTIL}`,
  `${NAMED},? (?:(?:is|are) )?not yet\\b`,
  `\\b(?:take|taking|took|pull|pulled|get|got) ${NAMED} (?:back |right )?out\\b`,
].map((words) => new RegExp(words, "gi"));
/** "I packed the wig, the boots aren't": the wig goes with "packed". */
const OF_ANOTHER = /\b(?:pack|packed|put|puts|took|take|got)\s*$/i;
/** "Don't leave the wig out." */
const DONT = /(?:\bnot|n't|\bnever)\s*$/i;
/** "No wait, I did pack it", or "and packed it", said after that. */
const PACKED_AFTER_ALL =
  /\b(?:no|wait|actually|oops|sorry)\b.*\bpack|(?<!(?:n't|not|never) )\bpacked (?:it|them)\b/i;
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
          if (!OF_ANOTHER.test(before)) return [found[1]];
          const names = found[1]
            .split(BETWEEN)
            .flatMap((name) => apart(name).split(". "));
          return names.slice(1).slice(-1);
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

/** "I packed my hat keep the wig out": two things, told in one breath. */
const NEXT = new RegExp(
  `(\\b(?:pack|packed|packing|put|wear|wearing|is|are|bring|bringing|took|take)\\b[^.,;!?\\n]*?)(?<!\\b(?:and|but|so|then|not|never|to|i|you|we|he|she|they|will|can|could|should|did|do|please|just|also)|n't|'\\w+) (?=(?:(?:leave|keep) (?:out (?!of\\b)${SOME}|${SOME} out)(?:${FOR_LATER})?(?:${BECAUSE})?|(?:(?:i|we) )?still need ${SOME} ${LATER})${ENDS})`,
  "gi",
);
function apart(name: string): string {
  const two = secondIn(name);
  return two ? `${two.first}. ${two.last}` : name;
}
const YET_AND =
  /(\bI haven't packed [^.;!?\n]+? yet)(?:,? (?:and|but|then|also|plus)\b)+ (?=\S)/g;
const inSentences = (text: string) =>
  text.replace(/[’‘]/g, "'").replace(NEXT, "$1. ");

const HOUR =
  "at (?:\\d{1,2}(?::\\d\\d)?(?: ?[ap]\\.?m\\.?)?|noon|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)";
const TIME = `(?:(?:right |just )?(?:for|until|till|'?til|in|on|at|before) )?(?:${WHEN}|later|last minute)`;
const LOOKS = "(?:my |our |her )?(?:hair|make-?up|face|teeth|nails|curls)";
const SETS_OFF =
  "(?:leave|go|are leaving|are going|'re leaving|'re going|are off|head out|set off|drive off|take off|get up|wake up|get ready|are ready|'re ready|get dressed|shower|have showered|'ve showered|check out|go to bed|load the car|pack the car)";
/** All that is said about when it goes in, and why not before. */
const REASONS = [
  FOR_NOW,
  TIME,
  `(?:right |just )?(?:until|till|'?til|before|when|because|since) (?:after )?(?:(?:i|we|they) ?${SETS_OFF}(?: ${HOUR})?|leaving|going|breakfast|bed)`,
  NEEDS_IT,
  `(?:to|(?:so )?(?:that )?(?:i|we|she|he|they) (?:can|could)) (?:still )?(?:wear|use|have|do|get|put|finish|style|curl|dry|charge)(?: on)?(?: (?:it|them|ready|dressed|${LOOKS}))?(?: on| with(?: it)?)?`,
  `for ${LOOKS}`,
].join("|");
const ONLY_A_REASON = new RegExp(
  `^(?: (?:${STAYS}|in|away|yet|last|aside|back|right|again|out(?: of (?:the|my|our) (?:\\w+ )?(?:bag|suitcase|case)s?)?))*(?:,? (?:(?:and|so|as|but|because|since|'?cause) )?(?:${REASONS}))*$`,
  "i",
);
/**
 * Whether what follows the thing is only when or why. "Until we leave" is, and
 * "until we leave dinner at 8" tells one more plan, which would be lost.
 */
export const isOnlyReason = (after: string) =>
  after.length < 200 && ONLY_A_REASON.test(after.replace(/[\s,]+$/, ""));
function losesMore({ from, to }: Turn): boolean {
  const [, things = ""] = to.match(/^I haven't packed (.+) yet$/) ?? [];
  const last = things.split(BETWEEN).at(-1) ?? "";
  return !isOnlyReason(from.slice(from.lastIndexOf(last) + last.length));
}

/**
 * What stays out for now, as what isn't packed yet. Where that would lose
 * something else she told, her own words stay as they are.
 */
export function withNotPacked(spoken: string): Turned {
  if (HAS_ALL.test(spoken)) return { plain: spoken, turns: [] };
  const text = inSentences(spoken);
  const ways = PACKED_BUT.test(text) ? [...WAYS, BUT_NOT] : WAYS;
  const first = turnedBy(text, ways);
  // What is told next is a sentence of its own, and may say the same.
  const next = turnedBy(first.plain.replace(YET_AND, "$1. "), ways);
  const turns = [...first.turns, ...next.turns];
  return turns.length > 0 && !turns.some(losesMore)
    ? { plain: next.plain, turns }
    : { plain: spoken, turns: [] };
}
