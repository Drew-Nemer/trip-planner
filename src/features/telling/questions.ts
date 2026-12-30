/**
 * Hears what is asked of the trip: "what's left to pack?", "when do we leave
 * for dinner?". Only questions the trip itself has the answer to. What to
 * wear, or where to eat, is for people to say.
 */

export type Ask =
  /** What still has to go into the bags. */
  | { ask: "left" }
  /** Whether these are packed, and where. */
  | { ask: "packed"; things: string }
  | { ask: "when"; what: string }
  | { ask: "where"; what: string }
  | { ask: "booked"; what: string }
  /** Where they sleep, on that day or all through. */
  | { ask: "stay"; day?: string }
  /** What still waits for a booking. */
  | { ask: "unbooked" }
  /** When to set off: for this, on this day, out of this place, or next. */
  | { ask: "leave"; what?: string; day?: string; from?: string }
  /** How far it is, or how long it takes: from there, or from the plan before. */
  | { ask: "far"; to: string; from?: string }
  | { ask: "worn"; what?: string }
  /** Everything on a day, "Saturday" or "tomorrow night". */
  | { ask: "day"; day: string }
  | { ask: "next" };

const IS = "(?:'s|s| is| are| was| were)";
const WE = "(?:i|we|you)";
/** "Where should we eat?" names nothing that is on the trip. */
const HAVE_TO =
  "(?: (?:have|need) to)?(?! (?:do|does|did|i|we|you|should|would|could|will|have to|need to|(?:get|wake|be) up|eat|sleep)\\b)";
const YET = "(?: (?:yet|already|again|now))*";
const DAY =
  "((?:on |for |this |next )*(?:today|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\\b.*)";
const GOING_ON =
  "(?:the plans?|our plans?|my plans?|on|doing|planned|happening|going on|up|there|anything|something|have|got)";

const STAY =
  "(?:hotel|motel|lodge|inn|cabin|airbnb|b&b|place (?=(?:is|are|do|did)\\b.*\\b(?:stay|sleep)))";

const HOW_FAR =
  "how (?:far(?: away)?|long|many (?:miles|minutes|hours))(?: of a (?:drive|walk|ride|way))?";
const GET = "(?: to (?:get|go|drive|walk|travel|ride))?";
/** "How far is it", "how long does it take us to drive". */
const IS_IT = `${HOW_FAR}(?:${IS} it|(?: does| will| would) it (?:take|be)(?: us| me)?| do ${WE} (?:have|need))${GET}`;
/** "How long does it take to get ready" goes nowhere. */
const TO =
  "to (?!(?:be|change|check|clean|do|dress|eat|finish|get|go|have|make|pack|set|shower|ski|unpack|wash)\\b)";
const THE_WAY = "(?:drive|walk|ride|way|trip|distance)";
const far = (to?: string, from?: string): Ask | null =>
  to ? { ask: "far", to, ...(from && { from }) } : null;

const asks = (words: string) => new RegExp(`^(?:${words})${YET}$`, "i");

/** The first that fits says what is asked. */
const WAYS: [RegExp, (...found: (string | undefined)[]) => Ask | null][] = [
  // Packing.
  [
    asks(
      `(?:what|how much|how many|which|is|is there|are there|do|have|anything|did)\\b.*\\b(?:left|still|else|missing|not|haven't|need|everything|all)\\b.*\\bpack(?:ed|ing)?`,
    ),
    () => ({ ask: "left" }),
  ],
  [
    asks(
      `(?:am i|are we) (?:all |fully )?(?:packed|(?:done|finished|through)(?: with)? packing)|(?:did|have) ${WE} (?:forget|forgotten|forgot) anything|(?:did|have) ${WE} (?:already )?pack(?:ed)? (?:everything|it all)|what (?:am i|are we) (?:missing|forgetting)|what (?:did|have) ${WE} (?:forget|forgotten|forgot)`,
    ),
    () => ({ ask: "left" }),
  ],
  [
    asks(
      `(?:did|have) ${WE} (?:already )?(?:pack(?:ed)?|bring|brought) (.+?)(?: in (?:the|my) .+?)?`,
    ),
    (things) => ({ ask: "packed", things: things ?? "" }),
  ],
  [
    asks(
      `(?:is|are) (.+?) (?:already )?(?:packed|in (?:the|my|a) (?:\\w+ )?(?:bag|suitcase|carry-?on|backpack|duffel)|on (?:the|my) (?:packing )?list)`,
    ),
    (things) => ({ ask: "packed", things: things ?? "" }),
  ],
  [
    asks("(?:which|what) bag (?:is|are|did i put) (.+?)(?: in)?"),
    (things) => ({ ask: "packed", things: things ?? "" }),
  ],

  // When to go. "When does the train leave?" is about the train.
  [
    asks(
      `(?:when|what time)(?: do| does| is| are|'s) (?!(?:i|we|you)\\b)(.+?) (?:leave|leaving|depart|departing|go|going)(?: ${DAY})?`,
    ),
    (what, day) => ({
      ask: "when",
      what: [what, day].filter(Boolean).join(" "),
    }),
  ],
  [
    asks(
      `(?:when|what time|how early|how soon)\\b.*?\\b(?:leave|leaving|head out|heading out|set off|get going|get ready)(?: (?:the \\w+ )?(?:for|to) (.+?))?`,
    ),
    (what) => ({ ask: "leave", ...(what && { what }) }),
  ],
  [
    asks(
      `(?:when|what time|how early|how soon)\\b.*?\\b(?:leave|leaving|head out|heading out|set off|get going)(?: (?!for\\b|to\\b)(.+?))??(?: ${DAY})?`,
    ),
    (from, day) => ({
      ask: "leave",
      ...(day && { day }),
      ...(from && { from }),
    }),
  ],

  // How far it is.
  [
    asks(
      `(?:${IS_IT}|(?:how (?:long|far)|what)${IS} the ${THE_WAY}) (?:from (.+?) to|between (.+?) and) (.+?)`,
    ),
    (from, other, to) => far(to, from ?? other),
  ],
  [asks(`how far apart${IS} (.+?) and (.+?)`), (from, to) => far(to, from)],
  [
    asks(
      `(?:${IS_IT}|how (?:long|far)${IS} the ${THE_WAY}) ${TO}(.+?)(?: from (.+?))?`,
    ),
    far,
  ],
  [
    asks(
      `how far(?: away)?${IS} (?!(?:it|the ${THE_WAY})\\b)(.+?)(?: away)?(?: (?:from|to) (.+?))?`,
    ),
    far,
  ],

  // What is worn.
  [
    asks(
      `what (?:am i|are we|do i|should i|will i|should we)(?: \\w+)? wear(?:ing)?(?: (?:to|for|on|at))?(?: (.+?))?`,
    ),
    (what) => ({ ask: "worn", ...(what && { what }) }),
  ],
  [
    asks(
      `(?:what${IS}|do i have|is there) (?:my|the|an?) (?:look|outfit) (?:for|on|to) (.+?)`,
    ),
    (what) => ({ ask: "worn", what }),
  ],

  // A day, and what comes next.
  [
    asks(
      `what${IS} (?:up )?(?:next|coming up|after this)(?: on (?:the|our|my) (?:plan|list|trip))?|what (?:do we do|are we doing) (?:next|after this|now)|what${IS} (?:the|our|my) next (?:plan|thing|stop)`,
    ),
    () => ({ ask: "next" }),
  ],
  [
    asks(
      `(?:what(?! time| day)|do(?! (?:the|an?|my|our|some)\\b)|is|are)\\b(?!.* (?:weather|wear|buy|bring|pack|rain|snow)\\b).*?\\b${GOING_ON}\\b.*? ${DAY}`,
    ),
    (day) => ({ ask: "day", day: day ?? "" }),
  ],
  [
    asks(`what${IS} ${DAY}(?: look(?:ing)? like)?`),
    (day) => ({ ask: "day", day: day ?? "" }),
  ],

  // Where they sleep, and what is left to book.
  [
    asks(
      `where(?:${IS}| do| did| will| am| can)? ${WE}(?: going to| gonna)? (?:stay|staying|sleep|sleeping)(?: at)?(?: ${DAY})?|(?:what|which)(?:${IS}| are)? (?:the |our |my )?${STAY}(?:${IS}| are| do| did| will| am)?(?: ${WE}| it)?(?: (?:staying|stay|sleeping|sleep|booked|in|at|called|for|on))*(?: ${DAY})?`,
    ),
    (day, other) => {
      const on = day ?? other;
      return { ask: "stay", ...(on && { day: on }) };
    },
  ],
  [
    asks(
      `(?:when|what time)(?: do| can| should| must| are| will| did)? ${WE} (?:(?:have|need|get|able|supposed) to )*check(?:ing)?[ -]?(in|out)(?: .+)?`,
    ),
    (side) => ({ ask: "when", what: `check ${side}` }),
  ],
  [
    asks(
      `(?:what|which|how much|anything|is|is there|are there|do|have)\\b.*\\b(?:left|still|else|not|isn't|aren't|haven't|need|needs|to|unbooked)\\b.*\\b(?:book|booked|booking|reserve|reserved|reservations?)`,
    ),
    () => ({ ask: "unbooked" }),
  ],

  // One plan.
  [
    asks(
      `(?:when|what time)(?: do| should| must| will)? ${WE} (?:(?:have|need) to )?be (?:at|in|there for|ready for) (.+?)`,
    ),
    (what) => ({ ask: "when", what: what ?? "" }),
  ],
  [
    asks(
      `(?:is|are) (.+?) (?:booked|reserved|confirmed)|(?:did|have) ${WE} (?:already )?(?:book(?:ed)?|reserved?|confirm(?:ed)?) (.+?)`,
    ),
    (one, other) => ({ ask: "booked", what: one ?? other ?? "" }),
  ],
  [
    asks(
      `(?!when ${WE}\\b)(?:when|what time|what day)(?:${IS}| do(?:es)?| did| can)?(?: ${WE})?${HAVE_TO} (.+?)(?: (?:start|starts|begin|begins|end|ends|finish|finishes|over|done|at|on|again|open))?`,
    ),
    (what) => ({ ask: "when", what: what ?? "" }),
  ],
  [
    asks(`is (.+?) (?:still )?at (?:\\d.*|noon|midnight)`),
    (what) => ({ ask: "when", what: what ?? "" }),
  ],
  [
    asks(
      `where(?:${IS}| do(?:es)?| did)?(?: ${WE})?${HAVE_TO} (?:put |have )?(.+?)(?: at)?|what${IS} the address (?:of|for) (.+?)`,
    ),
    (one, other) => ({ ask: "where", what: one ?? other ?? "" }),
  ],
];

const ABOUT =
  "(?:is|are|am|was|were|do|does|did|can|could|should|shall|will|would|have|has|else|time|day|kind|many|much|far|long|often|early|late|big|hot|cold|warm|deep)";
const THEM = "(?:i|we|you|they|it|he|she|there|this|that)";
/**
 * Asks, with or without the mark at the end: "who is going surfing". "Hike?"
 * is a plan that isn't sure yet, and "how about sushi" is a wish.
 */
const PLAINLY = [
  `(?:what|who|where|when|why|which|how)(?:'(?:s|re|ll|d)\\b| ${ABOUT}\\b)(?! about\\b)`,
  "(?:what|where|who) to\\b",
  "(?:tell|show) me\\b",
  `(?:is|are|was|were|does|did|has|will) (?:${THEM}|the|my|our)\\b`,
  `(?:am i|(?:do|have) ${THEM})\\b`,
  "(?:what|who|where|when|why|which|how)\\b(?! (?:about|if|don't|not)\\b).*\\?$",
  "(?:is|are|was|were|does|do|did|will|have|has)\\b.*\\?$",
].map((way) => new RegExp(`^${way}`, "i"));

const HOUR = /\bat \d|\d ?[ap]\.?m\b/i;
const DAY_NAME = /^(?:mon|tues|wednes|thurs|fri|satur|sun)day\b/i;
/** "Do brunch at 11?", unlike "Do they open at 11?" and "Is dinner at 7?". */
const THING_TO_DO = new RegExp(
  `^(?:do|have|will)\\b(?! (?:${THEM}|the|my|our)\\b)`,
  "i",
);

/** "Who's Afraid of Virginia Woolf at 8": a name, by its capitals. */
function isTitled(words: string): boolean {
  if (words.endsWith("?")) return false;
  const [, next = "", ...others] = words.split(/\s+/);
  const isBig = (word: string) => /^[A-Z]/.test(word) && !DAY_NAME.test(word);
  return isBig(next) && others.some(isBig);
}

/** Has an hour and only sounds like a question, so it must not be dropped. */
const isPlanAllTheSame = (words: string) =>
  HOUR.test(words) && (THING_TO_DO.test(words) || isTitled(words));

export function isPlainlyAsked(sentence: string): boolean {
  const words = sentence.replace(/[’‘]/g, "'").trim();
  return PLAINLY.some((way) => way.test(words)) && !isPlanAllTheSame(words);
}

/** What is asked, or null when the trip can't answer it. */
export function askOf(question: string): Ask | null {
  const words = question
    .replace(/[’‘]/g, "'")
    .replace(/[\s?.!]+$/, "")
    .trim();
  if (
    /^check (?:on )?(?:my|our|the) (?:things|packing|bags?|list)$/i.test(words)
  )
    return { ask: "left" };
  for (const [pattern, ask] of WAYS) {
    const found = words.match(pattern);
    if (found) return ask(...found.slice(1));
  }
  return null;
}
