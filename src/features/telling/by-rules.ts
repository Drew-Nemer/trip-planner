/**
 * Reads what was typed or dictated without asking anyone: which plans it
 * tells of, what is to be packed, what is packed, and what changes. It runs on
 * the phone and costs nothing. What it can't make out it says so, and it never
 * guesses past the words.
 */
import { readAddress } from "@/features/add-plan/address-in-line";
import {
  type Around,
  readDay,
  readFromTo,
} from "@/features/add-plan/day-in-line";
import { readLine } from "@/features/add-plan/line";
import {
  isHalfSaid,
  isStep,
  setAside,
  shorten,
} from "@/features/add-plan/shorten";
import type { LooseTime } from "@/features/itinerary/loose-time";
import { guessActivityCategory } from "@/features/itinerary/quick-add";
import { withoutTalk } from "@/features/packing/dictated";
import { parseQuickAdd } from "@/features/packing/quick-add";
import { isKnownThing } from "@/features/packing/words";
import { ALL_OF_IT, EXCEPT, isPlainlyAll } from "./all-of-it";
import { asAllPacked } from "./done-packing";
import { moreIn } from "./how-many";
import type { Meaning, Meant } from "./meant";
import { hasSomeOut } from "./not-packed";
import { mostlyThings, onlyThings } from "./only-things";
import { inPlainWords } from "./plain-words";
import { askOf, isPlainlyAsked } from "./questions";
import { partRunOn } from "./run-on";
import {
  asLine,
  besideLast,
  hasTickets,
  heardRight,
  hoursAsDigits,
  inOrder,
  isToldNext,
  OUR_STAY_IS,
  plainTimes,
  withoutFillers,
} from "./spoken";
import { withItsBag, withItsPerson, withWhatOneIs } from "./spoken-of";
import { couldBeBrought, takesHome } from "./take-home";
import { asCorrected } from "./taken-back";
import {
  afterOops,
  isOnlyTime,
  isOops,
  isWish,
  isWishedPlan,
  plainAsk,
  TAKES_BACK,
} from "./wishes";
import {
  asDressed,
  asWorn,
  dressedFor,
  IT_LOOKS,
  isGarment,
  isLookFor,
  isPiece,
  pieceFor,
  plansInClothes,
  saysWhatFor,
  WORN,
  wornTogether,
} from "./worn-words";

/** Between sentences, and where "then" starts the next thing. */
const SENTENCES =
  /(?<!\b(?:st|mt|dr|mr|mrs|ms|rd|ave|vs|no))(?:[.!]+|(?<=\?))(?=\s|$)|[;\n]+|,?\s+(?:and\s+)?then,?\s+/i;
/** Between things in one sentence, which may still be one thing. */
const PARTS = new RegExp(
  `(\\s*,\\s*(?:(?:and|but|plus|also)\\s+)*|\\s+(?:and|but|plus)\\s+(?:also\\s+)?|(?<!\\b(?:i|we|be|am|are|is|not|\\w+'\\w+|on|of|to))\\s+(?=wearing\\b)|${TAKES_BACK})`,
  "i",
);

const I = "(?:(?:i|we)(?:'ve|'m|'re|'ll| have| am| are| had| will)?\\s+)?";
const JUST = "(?:(?:already|also|just|both|finally|still|now)\\s+)*";
const OUR = "(?:the|my|our)";

const DAY =
  "(?:today|tonight|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)";

const on = (words: string) => new RegExp(`^${I}${JUST}${words}$`, "i");

/** What needs doing before a trip, as against what is a plan. */
const CHORES =
  "call|email|text|phone|message|book|reserve|order|buy|print|charge|pay|ask|find|renew|confirm|return|mail|ship|send|schedule|wash|clean|water|download|check (?!in\\b|out\\b)|look up|look into|figure out|tell|sign up|fill (?:out|up|in)|set up|update|cancel|pick up|drop off|refill|make sure|let \\w+ know";

type Asking = [RegExp, (...found: string[]) => Meaning[]];

const packs = (things: string, bag?: string): Meaning => ({
  do: "pack",
  things,
  ...(bag && { bag }),
});
const isIn = (things: string, bag?: string): Meaning => ({
  ...packs(things, bag),
  do: "pack",
  things,
  isPacked: true,
});

/** "Pack my bags" and "packing Friday night" are to do, and nothing to bring. */
const BAGS =
  "(?:for|(?:on |this )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tonight|tomorrow|morning|afternoon|evening|night)|(?:(?:all|my|our|the|of|up) )*(?:bags?|suitcases?|luggage|things|stuff|everything))\\b(?!,| and| in)";
const BAG_NAMED = `${OUR} ((?:[\\w'-]+ ){0,3}(?:bag|suitcase|case|luggage|trunk|carry[- ]?on|backpack|tote|cooler|duffel|purse|pouch|kit))`;
/** "Add slippers and a hat to my purse". */
const INTO_BAG = new RegExp(`\\S (?:to|in|into) ${BAG_NAMED}[.!]?$`, "i");
/** Said of all the things before it: "ID, wallet and charger in the purse". */
const PUT = "(?:put|pack|throw|stick|toss|place)";
const GOES = "(?:should go|has to go|have to go|go(?:es)?|belongs?)";
const INTO_A_BAG = [
  new RegExp(`^${PUT} (.+?) in(?:to|side)? ${BAG_NAMED}$`, "i"),
  new RegExp(`^(.+?) ${GOES} in(?:to|side)? ${BAG_NAMED}$`, "i"),
  // "Add slippers and a hat to my purse".
  new RegExp(`^add (.+?) (?:to|in|into) ${BAG_NAMED}$`, "i"),
];
const IS_IN_A_BAG = new RegExp(`^(.+?) in(?:to|side)? ${BAG_NAMED}$`, "i");
const ONE_OF_MINE = /^(?:my|our) \S+(?: (?!is\b|are\b)\S+)?$/i;
function intoABag(sentence: string): Meaning | null {
  for (const pattern of INTO_A_BAG) {
    const [, things, bag] = sentence.match(pattern) ?? [];
    // "The boots in the tote and the hat in my bag" are two bags.
    if (things && !/ in(?:to)? (?:the|my|our) /i.test(things)) {
      return packs(things, bag);
    }
  }
  // "Toothbrush in the toiletry bag" says it without a word for putting.
  const [, things, bag] = sentence.match(IS_IN_A_BAG) ?? [];
  const isThing = things && (onlyThings(things) || ONE_OF_MINE.test(things));
  return isThing ? packs(things, bag) : null;
}

/**
 * "Everything is packed except my charger": the charger comes last, and it is
 * the one thing that isn't. Each gives "everything except my charger".
 */
const SO_FAR = "(?: all| already| now| completely| fully)*";
const IS_PACKED = `(?: is| are|'s|'re| has been| got)?${SO_FAR} (?:packed|in the bag)(?: up| already| now)*`;
const without = (all: string, but: string) => `${all} except ${but}`;
/** "All packed", "I'm all packed", "packed it all". */
const ALL_PACKED = new RegExp(
  `^(?:(?:(?:i'm|i am|we're|we are)${SO_FAR}|all) packed(?: up)?|(?:(?:i|we)(?:'ve| have)?(?: already)? )?packed (?:it|them) all)$`,
  "i",
);
const ALL_BUT: Asking[] = [
  [ALL_PACKED, () => [isIn("everything")]],
  [
    new RegExp(
      `^${PUT} (${ALL_OF_IT}) in(?:to|side)? ${BAG_NAMED}${EXCEPT} (.+)$`,
      "i",
    ),
    (all, bag, but) => [packs(without(all, but), bag)],
  ],
  [
    new RegExp(
      `^(${ALL_OF_IT}) ${GOES} in(?:to|side)? ${BAG_NAMED}${EXCEPT} (.+)$`,
      "i",
    ),
    (all, bag, but) => [packs(without(all, but), bag)],
  ],
  [
    new RegExp(
      `^(?:(?:i|we)(?:'ve| have)?(?: already)? )?(?:packed(?: up)?|put) (${ALL_OF_IT}) in(?:to|side)? ${BAG_NAMED}${EXCEPT} (.+)$`,
      "i",
    ),
    (all, bag, but) => [isIn(without(all, but), bag)],
  ],
  [
    new RegExp(
      `^(${ALL_OF_IT})(?: is| are|'s)${SO_FAR} in(?:side)? ${BAG_NAMED}${EXCEPT} (.+)$`,
      "i",
    ),
    (all, bag, but) => [isIn(without(all, but), bag)],
  ],
  [
    new RegExp(
      `^(${ALL_OF_IT}(?: in(?:side)? ${OUR} .+?)?)${IS_PACKED}${EXCEPT} (.+)$`,
      "i",
    ),
    (all, but) => [isIn(without(all, but))],
  ],
  [
    new RegExp(`^${BAG_NAMED}${IS_PACKED}${EXCEPT} (.+)$`, "i"),
    (bag, but) => [isIn(without(`everything in the ${bag}`, but))],
  ],
  [
    new RegExp(
      `^(?:i'm|i am|we're|we are)${SO_FAR} (?:packed|(?:done|finished) packing)(?: up)?${EXCEPT} (.+)$`,
      "i",
    ),
    (but) => [isIn(without("everything", but))],
  ],
  [
    new RegExp(
      `^(?:(?:i|we)(?:'ve| have)?(?: already)? )?packed(?: up)? (${ALL_OF_IT})${EXCEPT} (.+)$`,
      "i",
    ),
    (all, but) => [isIn(without(all, but))],
  ],
];
function allBut(sentence: string): Meaning | null {
  for (const [pattern, means] of ALL_BUT) {
    const found = sentence.match(pattern);
    if (found) return means(...found.slice(1))[0];
  }
  return null;
}
/** "Everything is packed, I just need my hat" is no list with a hat on it. */
const HAS_ALL = /\b(?:everything|the rest|all packed)\b/i;
/** "Everything but my hat and the scarf is packed": they come last. */
const EXCEPT_FIRST =
  /\b(everything|all) (?:but|except(?: for)?) ([^.;!?]+?)( (?:is|are) packed| (?:goes|go) in(?:to)? (?:my|the|our) \S+?(?: (?:bag|case|suitcase))?)(?:(?=[.,;!?]|$)| (?:and|but|so) )/gi;
const exceptLast = (_: string, all: string, but: string, goes: string) =>
  `${all}${goes} except ${but}. `;
/** "Everything is packed. Except my charger." */
const EXCEPT_ALONE = new RegExp(
  `(\\b${ALL_OF_IT}\\b[^.!?;\\n]*)[.;]\\s+(?=(?:except|but not|apart from|aside from|other than)\\b)`,
  "gi",
);

/** What comes after a thing as the reason for it, and is no part of its name. */
const REASON =
  /,?\s+(?:because|'cause|cause|since|so|as|(?:i|we|they|it)(?:'m|'re|'s|'ll| am| are| is| will| can| have| don't| won't))\s+.+$/i;

/** Tried in this order, so "don't forget" is packing and not forgetting. */
const ASKINGS: Asking[] = [
  ...ALL_BUT,
  ...WORN,

  // To pack.
  [
    on(
      `(?:need|have|want|got|going|remember|don't (?:let me )?forget|do not forget|make sure|remind me)(?: me)? (?:to )?(?:pack (?!up\\b|${BAGS})|bring )(.+?)(?: in(?:to)? ${OUR} (.+))?`,
    ),
    (things, bag) => [packs(things, bag)],
  ],
  [
    new RegExp(`^pack(?:ing)? (${ALL_OF_IT})${EXCEPT} (.+)$`, "i"),
    (all, but) => [packs(without(all, but))],
  ],
  [
    on(
      `(?:(?:pack|packing) (?!up\\b|${BAGS})|(?:bring|bringing) )(.+?)(?: in(?:to)? ${OUR} (.+))?`,
    ),
    (things, bag) => [packs(things, bag)],
  ],
  [
    /^(?:don't (?:let me )?forget|do not forget|remember)(?: about)? (?!to\b)(.+)$/i,
    (things) => [packs(things)],
  ],
  [
    new RegExp(`^(?:add|put) (.+?) (?:to|on) ${OUR} (?:packing )?list$`, "i"),
    (things) => [packs(things)],
  ],
  [
    /^(?:(?:things )?to pack|packing list)\s*:?\s+(.+)$/i,
    (things) => [packs(things)],
  ],
  [on("need (?!to\\b)(.+)"), (things) => [packs(things)]],

  // Reached. "Check in at 4" is a plan, "checked in" is done.
  [
    on("checked in(?: (?:to|at|into) (.+?))?(?: (?:now|already))?"),
    (what) => [{ do: "reach", step: "check-in", ...(what && { what }) }],
  ],
  [
    on("checked out(?: (?:of|from) (.+?))?(?: (?:now|already))?"),
    (what) => [{ do: "reach", step: "check-out", ...(what && { what }) }],
  ],
  [
    on(
      "(?:arrived|got here|got there|made it|landed|here|there)(?: safely)?(?: (?:here|there))?(?: (?:at|in|to) (.+?))?(?: (?:now|already|finally))?",
    ),
    (what) => [{ do: "reach", step: "here", ...(what && { what }) }],
  ],

  // Not in the bag yet, or not any more.
  [
    /^(.+?) (?:isn't|aren't|is not|are not|hasn't been|haven't been|still (?:isn't|aren't)) (?:packed|in the bag)(?: yet)?$/i,
    (things) => [{ do: "unpack", things }],
  ],
  [
    /^(?:i|we)(?: still)? (?:haven't|have not|didn't|did not)(?: yet)? pack(?:ed)? (.+?)(?: yet)?$/i,
    (things) => [{ do: "unpack", things }],
  ],
  [on("unpack(?:ed)? (.+)"), (things) => [{ do: "unpack", things }]],
  [
    on(
      `(?:took|take|get|pull) (.+?) (?:back )?out(?: of ${OUR} (?:bag|suitcase|carry-on|backpack))?`,
    ),
    (things) => [{ do: "unpack", things }],
  ],

  // In the bag.
  [
    on(`packed (?:up )?(?!lunch|dinner)(.+?)(?: in(?:to)? ${OUR} (.+))?`),
    (things, bag) => [isIn(things, bag)],
  ],
  [
    /^(.+?)(?: is| are|'s|'re| has been| have been| got)(?: all| already| now)* packed(?: up| already| now)*$/i,
    (things) => [isIn(things)],
  ],
  [
    new RegExp(
      `^(.+?)(?: is| are|'s)(?: all| already| now)* in ${OUR} ((?:[\\w'-]+ ){0,3}(?:bag|suitcase|carry-on|backpack|tote|cooler|duffel|purse|pouch|kit))$`,
      "i",
    ),
    (things, bag) => [isIn(things, bag)],
  ],
  [
    // "Put the boots in the tote" says where they go, not that they are there.
    new RegExp(`^put (.+?) in(?:to)? ${OUR} (.+)$`, "i"),
    (things, bag) => [packs(things, bag)],
  ],
  [
    on(`(?:put|threw|stuck|tossed) (.+?) in(?:to)? ${OUR} (.+)`),
    (things, bag) => [isIn(things, bag)],
  ],

  // Not brought, or not packed yet: only she knows what comes of it.
  [
    on(
      "forgot (?:(?:to (?:pack|bring)|about) )?(?!to\\b|that\\b|about\\b|wh\\w+\\b|how\\b|it\\b)(.+)",
    ),
    (things) => [
      packs(things),
      { do: "todo", line: `Buy ${things.replace(/^(?:my|our)\s+/i, "")}` },
    ],
  ],

  // Stays at home.
  [
    on(
      "(?:not (?:bringing|taking|packing)|(?:won't|don't|do not|will not) (?:bring|take|pack|need(?! to)|need to (?:bring|take|pack)))(?: to)? (.+?)(?: anymore| any more| after all| this time)?",
    ),
    (things) => [{ do: "leave", things: things.replace(REASON, "") }],
  ],
  [
    on("(?:leave|leaving|left) (.+?) (?:at home|behind|home)"),
    (things) => [{ do: "leave", things }],
  ],

  [
    // "No wait, not the wig", right after it was listed. It may be a plan too.
    /^(?:(?:no|wait|oh|sorry|actually|and)[,\s]+)*(?:not|never ?mind|minus) (?:the|my|our|that|those) (.+)$/i,
    (things) =>
      isKnownThing(things)
        ? [{ do: "leave", things }]
        : [
            { do: "leave", things },
            { do: "drop", what: things },
          ],
  ],

  // Bought.
  [
    on(
      "(?:bought|picked up|got(?! to\\b| back\\b| there\\b| here\\b| in\\b| home\\b| up\\b)) (?!(?:a |an |the |our )?(?:\\w+ )?(?:reservations?|tables?|tickets?|bookings?|appointments?|rooms?)\\b)(.+)",
    ),
    (things) => [{ do: "get", things }],
  ],

  // To do. "Cancel the spa" may be a call to make as well.
  [
    /^(?:remind me|don't (?:let me )?forget|do not forget|remember) (?:to |about )(.+)$/i,
    (line) => [{ do: "todo", line }],
  ],
  [/^(?:to-?dos?|task)\s*:?\s+(.+)$/i, (line) => [{ do: "todo", line }]],
  [
    on("(?:need|have|got|want) to cancel (.+)"),
    (what) => [
      { do: "todo", line: `Cancel ${what}` },
      { do: "drop", what },
    ],
  ],
  [
    on(
      `(?:(?:need|have|got|want) to|should|must|gotta|better) ((?:${CHORES}).*)`,
    ),
    (line) => [{ do: "todo", line }],
  ],
  [
    // Nobody plans to "somebody has to feed the cat".
    /^(?:somebody|someone|one of us)(?: still| really)*(?: has to| needs to| should| must| has got to|'s got to| gotta) (.+)$/i,
    (line) => [{ do: "todo", line }],
  ],

  // Off the plan.
  [
    on(
      `(?:cancel|remove|delete|skip|scratch|drop(?! off| .+ (?:at|in|by|with) )|forget(?: about)?|get rid of)\\s+(.+?)(?: (?:from|off) ${OUR} (?:plans?|list|trip|calendar))?`,
    ),
    (what) => [{ do: "drop", what }],
  ],
  [
    new RegExp(
      `^take (.+?) off(?: ${OUR} (?:plans?|list|trip|calendar))?$`,
      "i",
    ),
    (what) => [{ do: "drop", what }],
  ],
  [
    on(
      "(?:not (?:doing|having|going to)|no longer (?:doing|having|going to)|no more) (.+?)(?: anymore| any more| after all)?",
    ),
    (what) => [{ do: "drop", what }],
  ],
  [
    /^(.+?)(?: is not|(?: is|'s) no longer| isn't| won't be) (?:happening|going to happen|on)(?: any ?more| after all)?$/i,
    (what) => [{ do: "drop", what }],
  ],
  [
    /^(.+?)(?: is| got| was| has been|'s) (?:cancell?ed|called off|off)$/i,
    (what) => [{ do: "drop", what }],
  ],

  // Another time, or another name.
  [
    /^rename (.+?) (?:to|as|into) (.+)$/i,
    (what, to) => [{ do: "change", what, to, isName: true }],
  ],
  [
    /^(?:put|have|do|schedule) (.+?) ((?:right|just|straight|directly) (?:after|before) .+)$/i,
    (what, to) => [{ do: "change", what, to }],
  ],
  [
    /^(?:do|have|start) (.+?) ((?:an?|half an?|\d+|two|three)(?: and a half)? (?:hours?|minutes?|mins?|days?) (?:later|earlier))$/i,
    (what, to) => [{ do: "change", what, to }],
  ],
  // The day before the last "to" is the one it is on now.
  [
    new RegExp(
      `^(?:move|push|shift|reschedule|bump|switch|change|slide) (.+? (?:on|from) (?:this |next )?${DAY}) (?:to|until|till|on(?:to)?) (.+)$`,
      "i",
    ),
    (what, to) => [
      {
        do: "change",
        what: what.replace(/ from (?=\S+(?: \S+)?$)/i, " on "),
        to,
      },
    ],
  ],
  [
    /^(?:move|push|shift|reschedule|bump|switch|change|slide) (.+?) from .+? to (.+)$/i,
    (what, to) => [{ do: "change", what, to }],
  ],
  [
    /^(?:move|push|shift|bump|slide|make(?! (?:(?:my|our|the) )?way\b)) (?!.* (?:up|forward) (?:by )?(?:an?|half|\d+|two|three)\b)(.+?)(?: (?:back|out))? (?:by )?((?:an?|half an?|\d+|two|three)(?: and a half)? (?:hours?|minutes?|mins?|days?)(?: later)?)$/i,
    (what, by) => [
      { do: "change", what, to: / later$/i.test(by) ? by : `${by} later` },
    ],
  ],
  // "Move the spa up an hour" is an hour earlier.
  [
    /^(?:move|push|shift|bump|slide|make) (.+?)(?: (?:up|forward))? (?:by )?((?:an?|half an?|\d+|two|three)(?: and a half)? (?:hours?|minutes?|mins?|days?)(?: earlier| sooner)?)$/i,
    (what, by) => [
      {
        do: "change",
        what,
        to: `${by.replace(/ (?:earlier|sooner)$/i, "")} earlier`,
      },
    ],
  ],
  [
    /^(?:move|push|shift|reschedule|bump|switch|change|slide|put(?! together\b)) (.+?)(?: back| forward| up| over)? (?:to|for|until|till|on|into|in) (.+)$/i,
    (what, to) => [{ do: "change", what, to }],
  ],
  [
    /^(.+?)(?: is| are|'s| got| was| has been)(?: now| actually)*(?: moved| pushed| rescheduled| changed)(?: back)? (?:to|for|until) (.+)$/i,
    (what, to) => [{ do: "change", what, to }],
  ],
  [
    /^(.+?)(?: is| are|'s) (?:now|actually) (?:at |on )?(.+)$/i,
    (what, to) => [{ do: "change", what, to }],
  ],
  [
    /^(.+?)(?: is| are|'s) (?:at|on) (.+?) (?:now|actually)$/i,
    (what, to) => [{ do: "change", what, to }],
  ],
  [
    /^(?:do|have) ((?:at )?\d.*|noon) instead(?: of .+)?$/i,
    (to) => [{ do: "change", what: "that", to }],
  ],
  [
    /^(?:make |do |have )?(.+?)(?: is| are|'s)? (?:at|on) (.+?) instead(?: of .+)?$/i,
    (what, to) => [{ do: "change", what, to }],
  ],
  [
    /^make (?!(?:(?:my|our|the) )?way\b)(it|that|this|.+?) ((?:at )?\d.*|noon|midnight|(?:on )?\w+day.*)$/i,
    (what, to) => [{ do: "change", what, to }],
  ],

  // Booked.
  [
    // "A table for two at The Barn" is where they eat.
    /^(?:(?:(?:we|i)(?:'ve|'ll)?(?: have| had| got| just| already)* )?(?:booked|reserved|have|got|made) )(?:us )?(?:a |the |our )?(?:table|(?:(breakfast|brunch|lunch|dinner) )?reservations?)((?: for \S+)?) at (?!\d)(.+)$/i,
    (meal, many, where) => [
      {
        do: "plan",
        line: `${meal ?? "Table"} at ${where}`,
        isBooked: true,
        ...(many && { note: `Table ${many.trim()}` }),
      },
    ],
  ],
  [
    /^(?:(?:it's|it is|that's|which is|already|all)\s+)*(?:booked|reserved|confirmed)(?: already| now)?$/i,
    () => [{ do: "book", what: "it" }],
  ],
  [
    /^(?:but\s+)?(?:(?:it's|it is|it|that's|is|still|we|i)\s+)*(?:not|isn't|haven't|hasn't been)(?: yet)? (?:booked|reserved|confirmed)(?: it)?(?: yet)?$/i,
    () => [{ do: "book", what: "it", isNotYet: true }],
  ],
  [
    /^(.+?)(?: is| are|'s|'re| has been)(?: all| now| already)* (?:booked|confirmed|reserved)(?: (?:for|at|on) (.+))?$/i,
    (what, to) => [{ do: "book", what, ...(to && { to }) }],
  ],
  [
    /^(.+?) (?:is|are|was)(?: still)?(?:n't| not)(?: yet)? (?:booked|confirmed|reserved)(?: yet)?$/i,
    (what) => [{ do: "book", what, isNotYet: true }],
  ],
  [
    on("(?:booked|confirmed|reserved) (.+?)(?: (?:for|at|on) (.+))?"),
    (what, to) => [{ do: "book", what, ...(to && { to }) }],
  ],
  IT_LOOKS,
];

const CHATTER =
  /^(?:that's (?:it|all|everything)|that is (?:it|all)|thanks?(?: you)?|(?:i'm|we're) (?:so |really |very )?(?:excited|happy|tired|ready|done)|(?:i |we )?can't wait|sounds good|yay|perfect|great|good)\b/i;
/** "Staying at the Marlowe", whose name doesn't say that it is a hotel. */
const STAYING =
  /\b(?:stay|staying|sleep|sleeping) (?:at|in) (?!bed\b|home\b|tonight\b|for\b)/i;
const isStaying = (said: string) =>
  STAYING.test(said) || OUR_STAY_IS.test(said);
/** "Booked", or "not booked yet", somewhere in what was said of a plan. */
function isBookedSaid(said: string): boolean | undefined {
  if (/\b(?:not|isn't|haven't)(?: yet)? (?:booked|reserved)\b/i.test(said)) {
    return false;
  }
  const isSaid =
    /\b(?:reservations?|booked|reserved)\b/i.test(said) || hasTickets(said);
  return isSaid || undefined;
}
/** All of it said to be polite, and never what a plan is called. */
const NO_PLAN =
  /^(?:that's (?:it|all|everything)|that is (?:it|all)|thanks?(?: you)?[.! ]*$|(?:i |we )?can't wait|(?:i'm|we're) (?:so |really |very )?(?:excited|happy|tired))\b/i;
const QUESTION =
  /\?$|^(?:what|when|where|who|how|which|why|do (?:i|we)|did (?:i|we)|is there|are there|should (?:i|we))\b/i;
/** Said while thinking, and nothing for a trip. */
const THINKS =
  /^(?:(?:hold|hang) on|let me (?:think|see)|give me an? (?:sec|second|minute|moment)|(?:one|just a) (?:sec|second|minute|moment)|never ?mind|(?:i'm )?not sure(?: yet)?|(?:i )?don't know(?: yet)?|h+m+|u+[mh]+)\b[^\p{L}]*$/iu;
/** The rest of the plan before it. */
const GOES_ON =
  /^(?:arriv|land|until|till|to\b|ends?\b|back by|for\b|with\b|at\b|in\b|near\b|from\b|by\b|around\b)/i;
/** "Leaving around 8" says when the drive before it is. */
const STARTS =
  /^(?:we're |we |i'm )?(?:leaving|leave|starting|starts?|departing|departs)\s+(?:at )?(?=\d|noon)/i;
/** What people do on a trip, beside what the app files as food or travel. */
const KNOWN_DOING =
  /\b(?:ski|snowboard|sled|skat|hik|spa\b|massage|tour|swim|visit|shop|tubing|snowshoe|museum|galler|show\b|concert|movie|party|hot tub|pool\b|walk|yoga|gym|sauna|game|church|hair|nails|facial|fireworks|sightsee|explor|market|theat|beach|bike|biking|kayak|zoo|aquarium|wedding|brunch)/i;

const isKnownPlan = (text: string) =>
  KNOWN_DOING.test(text) || guessActivityCategory(text) !== "activity";

/** A verb only counts where no hour makes a plan of it: "Pack at 9". */
const LISTS = new Set<Meaning["do"]>(["pack", "unpack", "leave", "get"]);

/** "Let's pack the boots", "we should do lunch": what to do is what counts. */
const LETS = new RegExp(
  `^(?:let's|(?:i|we) (?:should|could)(?! (?:${CHORES})))\\s+`,
  "i",
);
/** "At 8 instead of 7" is at 8. */
const INSTEAD = /\s+instead(?: of .+)?$/i;

function asked(words: string): Meaning[] | null {
  const text = plainAsk(words).replace(LETS, "");
  const home = takesHome(text);
  if (home) return home;
  for (const [pattern, means] of ASKINGS) {
    const found = text.match(pattern);
    if (!found) continue;
    const may = means(...found.slice(1).map((one) => one?.trim()));
    const [first] = may;
    if (!first || (LISTS.has(first.do) && saysHour(text))) continue;
    return may.map((one) =>
      one.do === "change" ? { ...one, to: one.to.replace(INSTEAD, "") } : one,
    );
  }
  return null;
}

const saysHour = (text: string) =>
  /\b\d{1,2}(?::\d\d| ?[ap]m\b)|\b(?:at|by) \d{1,2}\b(?!\w)|\bnoon\b/i.test(
    text,
  );

/** Something she said, as it grows while the parts of it are put together. */
type Clause = { said: string; may: Meaning[] | null };

const isList = ({ may }: Clause) => may !== null && LISTS.has(may[0].do);
/** What goes on or comes off, which the next words may add to. */
const wornIn = ({ may }: Clause) => (may?.[0].do === "wear" ? may[0] : null);

/** Where clothes are what it is about, and not what is worn to it. */
const SHOPS = /\b(?:shop|buy|get|pick|rent|return|fit|try|look|wash|clean)/i;

/** "And the red one on Saturday", "and boots to the skating". */
function wornElsewhere(part: string) {
  const worn = wornIn({ said: part, may: asked(`wearing ${part}`) });
  const things = worn?.plan && worn.things;
  return things && (isGarment(things) || /\bones?\b/i.test(things))
    ? worn
    : null;
}

/** "Make the dress green and long": the second word is about it too. */
function changedOn(
  { may }: Clause,
  part: string,
  around: Around,
): Meaning[] | null {
  const [last] = may ?? [];
  if (last?.do !== "restyle" || part.split(/\s+/).length > 3) return null;
  if (isKnownPlan(part) || saysWhen(signsIn(part, around))) return null;
  return isGarment(part) ? null : [{ ...last, as: `${last.as} ${part}` }];
}

/** What one part of a sentence says of when it is. */
function signsIn(part: string, around: Around) {
  const read = readLine(setAside(asLine(part, true)).line, around);
  const day = readDay(part, around).day;
  const words = part.split(/\s+/);
  return {
    hour: Boolean(read?.start_time),
    day: day !== null || Boolean(read?.outside),
    part: Boolean(read?.part && !read.byName) || Boolean(read?.meal),
    isStretch: Boolean(read?.nights),
    startsWithDay: [1, 2].some((count) => {
      const start = readDay(words.slice(0, count).join(" "), around);
      return start.day !== null && start.rest === "";
    }),
  };
}
const saysWhen = (signs: ReturnType<typeof signsIn>) =>
  signs.hour || signs.day || signs.part;

const HOUR = "(?:\\d{1,2}(?::\\d\\d)?(?:\\s?[ap]\\.?m\\b\\.?)?|noon|midnight)";
const ONLY_HOUR = new RegExp(
  `^(?=.*(?:[ap]\\.?m|:|noon|midnight)|(?:at|around|by|from) )(?:(?:at|around|by|from) )?${HOUR}(?:\\s?(?:-|–|to|until|till)\\s?${HOUR})?$`,
  "i",
);
/** "Saturday 10 am": a day, an hour or both, and not what happens then. */
function isOnlyWhen(part: string, around: Around): boolean {
  const { rest, day, part: of, outside } = readDay(part, around);
  const left = (outside ? part.replace(outside, "") : rest).trim();
  return left ? ONLY_HOUR.test(left) : Boolean(day || of || outside);
}

/** "Friday to Sunday" is when they stay at what stands beside it. */
function isOnlyFromTo(part: string, around: Around): boolean {
  const found = readFromTo(part, around);
  return found !== null && readDay(found.rest, around).rest === "";
}

/** Whether a part belongs to what came right before it. */
function belongs(
  before: Clause,
  joint: string,
  part: string,
  around: Around,
  /** "Saturday 10 am, sledding, noon, lunch" says when before each. */
  isWhenFirst: boolean,
): boolean {
  const now = signsIn(part, around);
  if (wornIn(before)) {
    if (wornElsewhere(part)) return false;
    return !now.hour && !now.day && (isGarment(part) || !isKnownPlan(part));
  }
  if (isList(before)) return !now.hour && !now.startsWithDay;
  if (before.may && before.may[0].do !== "todo") return false;
  // "Sleigh ride, Saturday 10 am": a phone puts a comma before the day.
  if (joint.includes(",") && isOnlyWhen(part, around)) {
    const was = signsIn(before.said, around);
    if (isWhenFirst || isOnlyWhen(before.said, around)) return false;
    return !(now.hour && was.hour) && !(now.day && was.day);
  }
  if (ONLY_NIGHTS.test(part)) return true;
  if (isOnlyFromTo(before.said, around)) return !now.day;
  const was = signsIn(before.said, around);
  if (isOnlyFromTo(part, around)) return !was.day;
  // "Wake up at 7 and have breakfast" is one morning, and one hour.
  const [lastStep = ""] = before.said.split(/\s*,\s*|\s+and\s+/).slice(-1);
  const step = lastStep
    .replace(/^(?:(?:so|on)\s+)*\w+day\s+(?:morning\s+)?/i, "")
    .replace(/\s+at \d.*$/, "");
  if (isStep(step) && MORNING.test(part)) {
    return !(now.hour && was.hour) && !now.startsWithDay;
  }
  // Pictures belong to the ride they are taken on, and not to the way back.
  if (PHOTOS.test(part) && !now.hour && !now.startsWithDay) {
    return !GOING_BACK.test(before.said);
  }
  if (GOES_ON.test(part)) return !(now.hour && was.hour) || /^arr/i.test(part);
  if (now.hour && was.hour) return false;
  if (now.startsWithDay) return false;
  const isAnd = !joint.includes(",");
  if (isAnd && isDoing(before.said, around) && isDoing(part, around)) {
    return false;
  }
  if (isPiece(part) && SHOPS.test(before.said)) return true;
  // "The Ben and Jerry's factory": a phone gives names their capitals.
  if (isAnd && /\p{Lu}[\p{L}'.]*$/u.test(before.said) && /^\p{Lu}/u.test(part))
    return true;
  if (now.hour && PERSON.test(part)) return false;
  const endsAtPlace = /\b(?:at|in|near|from|to) (?:the )?\S+( \S+){0,3}$/i.test(
    before.said,
  );
  if (now.hour) {
    if (isKnownPlan(part)) return false;
    return isAnd || (endsAtPlace && /^[A-Z]/.test(part));
  }
  if (isKnownPlan(part)) {
    // "Skiing and shopping" is one afternoon. "Spa at 2 and dinner" is not.
    return (
      isAnd &&
      (!saysWhen(was) ||
        guessActivityCategory(part) === guessActivityCategory(before.said))
    );
  }
  // "The tour at 3 and go bowling": that hour is not the bowling's.
  if (was.hour && TO_DO.test(part) && !/\b(?:there|it|them)\b/i.test(part)) {
    return false;
  }
  return isAnd || endsAtPlace;
}

/** "Harbor Hotel, 3 nights": how long they are at what was just said. */
const ONLY_NIGHTS =
  /^(?:for )?(?:\d{1,2}|a|one|two|three|four|five|six|seven|eight|nine|ten) nights?$/i;
/** One more step of a morning, or what it ends with. */
const MORNING =
  /^(?:(?:wake|get) up|(?:take a )?shower|get (?:ready|dressed)|do (?:my )?(?:hair|makeup)|(?:have|get|eat|grab|make) (?:\w+ )?(?:breakfast|brunch|coffee)|check(?:ing)? out)\b/i;
const PHOTOS =
  /^(?:(?:tak(?:e|ing)|get(?:ting)?|snap(?:ping)?) )?(?:[\w']+ ){0,3}(?:photos?|pictures?|pics?|selfies?)\b/i;
/** A way there or back, which ends where the next thing starts. */
const GOING_BACK =
  /^(?:return|(?:get|go|head) (?:to|back)|back|make (?:(?:my|our) )?way|(?:drive|walk|come) (?:to|back|home)|take (?:the |a )?(?:shuttle|bus|train|ferry|taxi|gondola))\b/i;
/** "Go bird watching", "return to the lodge": said as something to do. */
const TO_DO =
  /^(?:(?:go|try) (?:[\w-]+ )?\w+ing|(?:get|go|return|head|come|walk) (?:back )?to|return|back to|make (?:(?:my|our) )?way|visit|explore|see|watch|meet|buy|pick up|drop off|stop (?:at|by|in)|hang out|check out|try)\b/i;
/** "Let's go bowling", "we want to see the castle". */
const WANTS_TO =
  /^(?:let's|(?:i|we)(?:'m|'re|'ll|'d like to| am| are| will| should| want to| need to)?(?: going to| gonna)?)\s+(?=\S)/i;
/** Two things to do, and no word of one being a part of the other. */
const DOING =
  /^(?:(?:do|go|have|play|watch|take)\s+)?(?:(?:some|a|the)\s+)?(?:[\p{L}-]{3,}ing|karaoke|yoga|(?:board |card |video )?games|cards|bingo|trivia|darts|billiards|(?:the )?(?:hot tub|sauna|pool|spa)|(?:a )?(?:massage|movie|bonfire|concert)|fireworks|mini golf|arcade)$/iu;
/** With its day and hour left out: "karaoke Friday night at 9". */
const isDoing = (words: string, around: Around) =>
  DOING.test(
    readDay(plainTimes(words), around)
      .rest.replace(/\s+(?:at|around|by) \d{1,2}(?::\d\d)?(?:\s?[ap]m)?\b/i, "")
      .trim(),
  );

/** Somebody waits there at that hour. */
const PERSON = /^(?:pick up|drop off|meet(?: up)?(?: with)?) \p{Lu}/u;

/** What can be given another time right after it was told. */
const HAS_TIME = new Set<Meaning["do"]>(["plan", "change", "book"]);
const isTimed = (clause: Clause | undefined) =>
  clause !== undefined && (!clause.may || HAS_TIME.has(clause.may[0]?.do));

/** "Ten, no, eleven": the time it is after all, for what was just told. */
function timeAfterAll(words: string): Meaning[] | null {
  if (!isOnlyTime(words)) return null;
  const to = hoursAsDigits(`at ${words}`).replace(/^at (?!\d|noon)/i, "");
  return [{ do: "change", what: "that", to: to.replace(INSTEAD, "") }];
}

/** "On Saturday I'd like to go sledding" is a plan, not what a look is for. */
const WANTS = /\b(?:i|we)(?:'\w+|\s)/i;

/** Keeps the commas of an address out of the way while a line is parted. */
const HELD = "\u0001";
function holdAddress(sentence: string): string {
  const address = readAddress(sentence)?.address;
  return address
    ? sentence.replace(address, address.replaceAll(",", HELD))
    : sentence;
}

/**
 * The clauses of one sentence, each with what it asks for. The one told before
 * it is what "no, make that 8" is about.
 */
function clausesOf(
  sentence: string,
  around: Around,
  before: Clause | undefined,
): Clause[] {
  const pieces = holdAddress(sentence).split(PARTS);
  const isWhenFirst =
    isOnlyWhen(pieces[0], around) && signsIn(pieces[0], around).hour;
  const clauses: Clause[] = [];
  let joint = "";
  let isTakenBack = false;
  for (const [at, piece] of pieces.entries()) {
    if (at % 2 === 1) {
      joint = piece;
      continue;
    }
    if (isOops(piece)) {
      isTakenBack = true;
      continue;
    }
    const whole = piece.replaceAll(HELD, ",");
    const last = clauses.at(-1);
    const isFixable = isTimed(last ?? before);
    const fixed = isFixable ? afterOops(whole) : null;
    const part = withoutFillers(fixed ?? whole);
    if (!part) continue;
    const again =
      isFixable && (isTakenBack || fixed !== null) ? timeAfterAll(part) : null;
    isTakenBack = false;
    if (again) {
      clauses.push({ said: part, may: again });
      continue;
    }
    const may = asked(part);
    const dressed = may ? null : plansInClothes(part);
    if (dressed) {
      const [plan, clothes] = dressed;
      clauses.push(
        { said: plan, may: asked(plan) },
        { said: clothes, may: asked(`wearing ${clothes}`) },
      );
      continue;
    }
    const [first] = may ?? [];
    // "For dinner, I'm wearing the black dress", which is no dinner to add.
    if (last && !last.may && saysWhatFor(last.said) && !WANTS.test(last.said)) {
      const words = first?.do === "wear" ? part : isGarment(part) && part;
      const both = words && asked(`${last.said}, ${words}`);
      if (both) {
        last.said += joint + part;
        last.may = both;
        continue;
      }
    }
    if (last && !may && STARTS.test(part) && !signsIn(last.said, around).hour) {
      last.said += ` at ${part.replace(STARTS, "")}`;
    } else if (
      last &&
      !last.may &&
      !may &&
      joint.includes(",") &&
      isPiece(part) &&
      !SHOPS.test(last.said) &&
      (isKnownPlan(last.said) || saysWhen(signsIn(last.said, around)))
    ) {
      // "Dinner at 7, red dress."
      clauses.push({ said: part, may: asked(`wearing ${part}`) });
    } else if (
      last &&
      !may &&
      belongs(last, joint, part, around, isWhenFirst)
    ) {
      const worn = wornIn(last);
      if (worn) {
        // "To dinner, and gold heels": they are worn, and no part of dinner.
        const key = worn.things || !worn.off ? "things" : "off";
        const words = [worn[key], part].filter(Boolean).join(", ");
        last.said += joint + part;
        last.may = [{ ...worn, [key]: words }];
        continue;
      }
      const [list] = last.may ?? [];
      // "In the carry-on, and a hat": the hat is not in the bag's name. "And the
      // rest in the suitcase" goes in a bag of its own.
      if (list?.do === "pack" && list.bag) {
        const own = list.isPacked ? null : intoABag(`put ${part}`);
        clauses.push({
          said: part,
          may: [own ?? { ...list, bag: undefined, things: part }],
        });
        continue;
      }
      last.said += joint + part;
      // With the whole of it, "pack my boots" is "pack my boots and hat".
      last.may = last.may && (asked(last.said) ?? last.may);
    } else if (last && !may && changedOn(last, part, around)) {
      last.may = changedOn(last, part, around);
      last.said += joint + part;
    } else if (last && !may && wornIn(last) && wornElsewhere(part)) {
      const [before, now] = [wornIn(last), wornElsewhere(part)];
      if (before?.plan || !before?.things || !now) {
        clauses.push({ said: part, may: now && [now] });
      } else {
        // "The black dress and gold heels to dinner" is all for dinner.
        const things = `${before.things}, ${now.things}`;
        last.said += joint + part;
        last.may = [{ ...before, things, plan: now.plan }];
      }
    } else {
      clauses.push({ said: part, may });
    }
  }
  return clauses;
}

/** "Saturday morning at 9" is 9 AM, and "that evening at 9" is 9 PM. */
const inHalf = (line: string, part: LooseTime) =>
  line.replace(
    /\b((?:at|from) \d{1,2}(?::\d\d)?)(?![\d:]|\s?[ap]m\b)/i,
    `$1${part === "morning" ? "am" : "pm"}`,
  );

/** Says the part of the day where it is read, and not in a "because". */
function withPart(line: string, part: LooseTime): string {
  const what = setAside(line).line;
  return line.startsWith(what)
    ? `${what} ${part}${line.slice(what.length)}`
    : `${line} ${part}`;
}

/** "Can you put the boots in the tote?" wants it done. */
const isRequest = (raw: string) =>
  /^\W*(?:(?:okay|ok|so|hey|and|also|then|now|please)\W+)*(?:can|could|would) you\b/i.test(
    raw,
  );

/** What is to be answered, as against what is wished for with a "can we". */
function isQuestion(sentence: string, around: Around): boolean {
  if (askOf(sentence)) return true;
  const isPlain = isPlainlyAsked(sentence);
  if (!isPlain && !QUESTION.test(sentence) && !isWish(sentence)) return false;
  const words = sentence.replace(/\s*\?+$/, "");
  const [wished] = (isWish(words) && asked(words)) || [];
  if (wished?.do === "drop") return false;
  // "Can we change what I'm wearing?" names no plan.
  if (wished?.do === "change" && !QUESTION.test(wished.what)) return false;
  if (isPlain) return true;
  const signs = signsIn(words, around);
  return !signs.hour && !(signs.day && isWishedPlan(words));
}

/**
 * "Breakfast at 9, lunch at 1 and dinner at 7 on Saturday" is all Saturday,
 * where the only day comes last. Null when a day is said before that.
 */
function dayOfAll(parts: string[], around: Around): string | null {
  const said = parts.flatMap((part) => part.split(PARTS).filter(Boolean));
  const days = said.map((part) => readDay(part, around).day);
  const last = said.at(-1) ?? "";
  if (days.slice(0, -1).some(Boolean)) return null;
  return signsIn(last, around).startsWithDay ? null : (days.at(-1) ?? null);
}

/** "It starts at 2", "we go at 10", "that's at 7". */
const ITS_HOUR =
  /^(?:(?:that|it|this)(?:'s| is| starts| begins| would be| will be| should be)|(?:we|i)(?:'ll|'re| will| should| have to| need to| want to)? (?:go|going|start|starting|be there|get there|meet there|do (?:it|that))|starts|starting) (.+)$/i;
/** The hour of the plan told right before, where that has none yet. */
function hourOfIt(sentence: string, last: Meant | undefined): Meaning[] | null {
  const [plan] = last?.may ?? [];
  const [, when] = sentence.match(ITS_HOUR) ?? [];
  if (!when || !isOnlyTime(when) || plan?.do !== "plan") return null;
  if (/\bat \d|\bnoon\b/i.test(plan.line)) return null;
  return [{ do: "change", what: "that", to: when }];
}

/** "Packed the kite and the wig stays out": which is which, no rule can tell. */
const withoutMixedUp = (one: Meant): Meant =>
  one.may.some((read) => "things" in read && hasSomeOut(read.things ?? ""))
    ? { ...one, may: [] }
    : one;

/** Each thing that was told, in the order it was said. */
export function readTold(text: string, around: Around): Meant[] {
  const told: Meant[] = [];
  /** The day that was said last. After a change it is that plan's own. */
  let near: string | undefined;
  const { plain } = inPlainWords(text);
  const spoken = heardRight(
    plainTimes(inOrder(asCorrected(withItsBag(withItsPerson(plain))))),
  );
  const sentences = spoken
    .replace(EXCEPT_ALONE, "$1 ")
    .replace(EXCEPT_FIRST, exceptLast)
    .split(SENTENCES)
    .map((one) => {
      const parts = partRunOn(besideLast(one ?? ""));
      // "When do we check in" is one question, though a verb is in it.
      const isAll = parts.length > 1 && !askOf(parts[0]) && askOf(one ?? "");
      return isAll ? [one] : parts;
    });
  near = dayOfAll(sentences[0] ?? [], around) ?? undefined;
  for (const raw of sentences.flat()) {
    const sentence = withoutFillers(raw ?? "");
    if (!sentence || CHATTER.test(sentence) || THINKS.test(sentence)) continue;
    if (isHalfSaid(sentence)) continue;
    if (BREAKS_OFF.test(sentence) && !saysWhen(signsIn(sentence, around))) {
      told.push({ said: sentence, may: [] });
      continue;
    }
    const theirs = sentence.replace(/\s*\?+$/, "");
    const bagged = allBut(theirs) ?? intoABag(theirs);
    const dressed = bagged
      ? null
      : (wornTogether(theirs) ?? dressedFor(theirs) ?? pieceFor(theirs));
    const all = bagged ? [bagged] : dressed ? asked(dressed) : null;
    if (all) {
      told.push({ said: theirs, may: all });
      continue;
    }
    const words = asWorn(theirs);
    const isTold = isRequest(raw) && (words !== theirs || asked(words));
    if (!isTold && isQuestion(sentence, around)) {
      told.push({ said: sentence, may: [], isQuestion: true });
      continue;
    }
    const its = hourOfIt(sentence, told.at(-1));
    if (its) {
      told.push({ said: sentence, may: its });
      continue;
    }
    const things = asked(sentence) ? null : onlyThings(sentence);
    const before = told.at(-1)?.may[0]?.do;
    if (things && !(things.isAllWorn && before === "wear")) {
      // "Dinner at 7. Red dress and gold heels." is what is worn to it.
      const worn =
        things.isAllWorn && before === "plan"
          ? asked(`wearing ${sentence}`)
          : null;
      told.push({ said: sentence, may: worn ?? [packs(sentence)] });
      continue;
    }
    const extra = asked(sentence) ? null : moreIn(sentence);
    if (extra && isKnownThing(extra.name)) {
      told.push({ said: sentence, may: [packs(sentence)] });
      continue;
    }
    const some =
      asked(sentence) || before === "wear" || HAS_ALL.test(sentence)
        ? null
        : mostlyThings(sentence);
    if (some && !some.unknown.some(isKnownPlan)) {
      const known = some.known.join(", ");
      told.push({ said: known, may: [packs(known)] });
      for (const one of some.unknown) {
        told.push({ said: one, may: [packs(one), { do: "plan", line: one }] });
      }
      continue;
    }
    const either = asked(sentence) ? null : couldBeBrought(sentence);
    if (either && !isKnownPlan(sentence)) {
      // "Also a jar of honey", right after what she takes home.
      const [last] = told.at(-1)?.may ?? [];
      const isMore =
        /^\W*(?:and|also|plus|oh)\b/i.test(raw ?? "") &&
        (last?.do === "get" || last?.do === "pack");
      told.push({
        said: sentence,
        may: isMore ? [{ ...last, things: sentence }] : either,
      });
      continue;
    }
    const clauses = clausesOf(words, around, told.at(-1));
    /** "Friday night karaoke and cards at 9": the cards are at night too. */
    let night: LooseTime | null = null;
    for (const [at, { said, may }] of clauses.entries()) {
      const isWithLast = words.includes(`${clauses[at - 1]?.said} and ${said}`);
      if (!isWithLast) night = null;
      const next = clauses[at + 1]?.said ?? "";
      const isWithNext =
        words.includes(`${said} and ${next}`) && isDoing(said, around);
      if (may) {
        told.push({ said: clauses.length === 1 ? theirs : said, may });
        if (/^(?:change|book|reach)$/.test(may[0].do)) near = undefined;
        continue;
      }
      // "And the scarf", or "Sam the suit to dinner", after what is worn.
      const goesOn =
        told.at(-1)?.may[0]?.do === "wear" &&
        (isPiece(said) || wornElsewhere(said));
      const worn = goesOn ? asked(`wearing ${said}`) : null;
      if (worn) {
        told.push({ said, may: worn });
        continue;
      }
      const from = { ...around, near: near ?? around.near };
      const own = readDay(said, from);
      const { rest } = own;
      // "Bowling and karaoke Friday night": both are on Friday night.
      const both =
        isWithNext && own.day === null && own.part === null
          ? readDay(next, from)
          : own;
      const { day } = both;
      if (both.part === "evening") night = both.part;
      const isLate = night && !/\b(?:breakfast|brunch|coffee)\b/i.test(said);
      const part = both.part ?? (isLate ? night : null);
      const last = told.at(-1);
      // "Saturday." on its own says when for what comes after it.
      if (day && !/[a-z]{2}/i.test(rest.replace(/\b(?:on|so|and)\b/gi, ""))) {
        near = day;
        continue;
      }
      near = day ?? near;
      const signs = signsIn(said, from);
      // "From Friday to Sunday" is one stretch, not a day in the line.
      const bare = asLine(signs.isStretch ? said : rest, true);
      const line = !part
        ? bare
        : signs.hour
          ? inHalf(bare, part)
          : withPart(bare, part);
      const isStay = isStaying(said);
      const isBooked = isBookedSaid(said);
      const isPlan =
        isStay ||
        isWithNext ||
        signs.hour ||
        signs.day ||
        signs.part ||
        isKnownPlan(line) ||
        TO_DO.test(withoutFillers(rest).replace(WANTS_TO, "")) ||
        (last?.may[0]?.do === "plan" && line.split(/\s+/).length <= 5);
      told.push({
        said,
        may: isPlan
          ? [
              {
                do: "plan",
                line,
                ...(near && { near }),
                ...(own.day !== null && { isDaySaid: true }),
                ...(isStay && { isStay }),
                ...(isBooked !== undefined && { isBooked }),
                ...(isToldNext(said, spoken) && { isNext: true }),
              },
            ]
          : [],
      });
    }
  }
  return withWhatOneIs(told.map(withoutMixedUp));
}

/** "Black dress and heels to dinner" is what is worn, unless it is to pack. */
export function inFullFor(into: "plan" | "pack" | "look", text: string) {
  const line = text.trim();
  // "Take off X and put on Y" says all of it by itself.
  if (inPlainWords(line).turns.length > 0) return text;
  const isLook =
    into === "look"
      ? wornElsewhere(line)
      : into === "plan" && isLookFor(line) && !saysHour(line);
  return isLook && !asked(line) ? `Wearing ${line}` : text;
}

/** Really asked. "Hike?" is a plan that isn't sure yet, and stays one. */
const isPutToTrip = ({ said, isQuestion }: Meant) =>
  isQuestion === true &&
  (askOf(said) !== null ||
    isPlainlyAsked(said) ||
    isWish(said) ||
    /^(?:can|could|should|shall|may) (?:i|we|you|they|it)\b/i.test(said));

/** Says that something is not so, or does something to a plan. */
const NO_NAME =
  /\b(?:isn't|aren't|wasn't|won't|can't|cannot|couldn't|don't|doesn't|didn't|not|never|any ?more|instead)\b|^(?:put|make|let|remember|rename|add|invite)\b/i;
/** Somebody talking. With an hour it may still be called so: "Are You There". */
const TALK =
  /\b(?:i|i'm|we|we're|it|it's|you|they|should|would|could|will|gonna)\b|^(?:maybe|that's|this is|there's)\b/i;
/** "We have a table at Rosa's" tells of a plan, and doesn't name it. */
const TELLS =
  /^(?:(?:i|we|they)(?:'[a-z]+)?|there(?:'s| is| are)|it's|nothing|no plans?)\s/i;
/** Has a reason or a condition in it, so an hour may belong to that. */
const HINGES =
  /\b(?:because|since|unless|if|so that|cause|although|while|until|till)\b/i;
/** "Coffee right after the tour" is on the day of the tour. */
const BESIDE_PLAN =
  /\b(?:right|just|straight|directly|immediately) (?:after|before) (?!(?:breakfast|brunch|lunch|dinner|supper)\b)/i;
/** "The show starts at 5" may be the show that is on the plan. */
const SAYS_ITS_HOUR =
  /^(?:can|could|will|does|should) .+ (?:start|begin|end|open|close)\b|\S (?:starts?|begins?|ends?|finish(?:es)?|opens?|closes?) (?:at|by|around)\b/i;
/** "Then we go to the", and nothing after it. */
const BREAKS_OFF =
  /\b(?:to|at|in|with|from|for|and) (?:the|an?|my|our|this|that)$/i;
/** "Climb the tower", with its verb still in front, was not made out. */
const STILL_SAID =
  /^(?:get|go|head|take|catch|do|have|grab|check|stop|swing|hit|come|bring|drop|pick|walk|drive|ride|hike|climb|wander|explore|play|rent|buy|call|meet|watch|visit|see|eat|make|relax|rest|shower)\b/i;
/** These say how, and never what: "Catch the sunset" is the sunset. */
const SAYS_HOW =
  /^(?:take|catch|do|have|grab|check|hit|stop|swing|come|head|get|go)\s+(?:\p{Ll}\S*\s+)?\p{Ll}/u;
/** What comes after these is not what the plan is called. */
const HARD_TO_NAME =
  /^(?:return|spend|find|try|stay(?:ing)?|wait|start|finish|begin|continue|see if|look|use|give|tell|ask|show|let's see)\b/i;
/** "Drive home around", with the hour taken out of it. */
const CUT_OFF =
  /\b(?:around|about|until|till|for|from|with|to|at|by|and|or|so|then|the|a)$/i;
/** "Lighthouse around 2" has words left over that are no name. */
const LEFT_OVER =
  /^\d{1,2} \p{Ll}|\b(?:around|about|at|by|to|from|till|until) \d|\b(?:mon|tues|wednes|thurs|fri|satur|sun)day\b|^(?:that|this|these|those|some|free|find)\b/iu;
/** Small words, which make a name no harder to read. */
const SMALL = /^(?:a|an|the|at|in|on|of|to|by|for|from|with|and|near|over|&)$/i;
/** With more words than this it was not read, only taken over. */
const MOST_WORDS = 5;
/** Nobody wonders about a name as short as this: "Go Skate Boston". */
const FEW_WORDS = 3;
/** Whoever says more than this in one go tells of more than a name. */
const MOST_SAID = 12;

/**
 * One short plan that is what it says: "Fri dinner 7pm", "Pine Lodge, Friday
 * to Sunday". A wrong plan costs more than one more tap, so whatever the rules
 * are not sure of is told, and she sees how it was understood.
 */
function isPlainPlan(text: string, around: Around): boolean {
  const said = withoutFillers(text);
  const all = said.split(/\s+/).length;
  // An address is long, and as plain as can be.
  if (all > MOST_SAID && !/\d/.test(said)) return false;
  if (HARD_TO_NAME.test(said) || HINGES.test(said)) return false;
  if (BESIDE_PLAN.test(said) || SAYS_ITS_HOUR.test(said)) return false;
  if (
    BREAKS_OFF.test(said) ||
    isStaying(said) ||
    /^(?:booked|reserved)\b/i.test(said)
  )
    return false;
  if (heardRight(text) !== text) return false;
  const read = readLine(setAside(asLine(text)).line, around);
  if (!read) return true;
  const { title, category } = shorten(read.title, read.category);
  const words = title.split(/\s+/);
  const length = words.filter((word) => !SMALL.test(word)).length;
  if (length > MOST_WORDS || NO_NAME.test(title)) return false;
  // While she is still typing it, "Dinner at" is not cut off by us.
  const isCut = CUT_OFF.test(title) && !CUT_OFF.test(said);
  if (isCut || LEFT_OVER.test(title)) return false;
  // "Jazz festival Friday to Sunday" is no stay, and its end would be lost.
  if (category !== "lodging" && readFromTo(said, around)) return false;
  if (/ing and \p{L}+ing$/iu.test(title)) return false;
  // "Lunch and a walk" is a name, and more than that may be two plans.
  if (words.length > FEW_WORDS + 1 && / and \p{Ll}/u.test(title)) return false;
  // "Take the kids to the zoo" is no way to the zoo.
  if (/^take /i.test(said) && category !== "travel" && / to /.test(title)) {
    return false;
  }
  if (TELLS.test(said)) return false;
  if (length > FEW_WORDS && STILL_SAID.test(said)) return false;
  const how = title.charAt(0).toLowerCase() + title.slice(1);
  if (words.length > FEW_WORDS && SAYS_HOW.test(how)) return false;
  return Boolean(read.start_time) || !TALK.test(title);
}

/** Somebody telling, as against a list of things. */
const SPEAKS =
  /\b(?:i|i'm|i've|i'll|we|we're|we've|we'll|it|it's|is|are|was|goes?|going|put|need|forgot|bought|buy|found|got|this|these|that's|more|another|instead|not|move|change(?! of\b)|bring|leave)\b|^(?:no|wait|actually|take|add|make)\b|\bin (?:the|my|our) |\d\s?[ap]\.?m\b|\bat (?:\d|noon)|\S\s+pack(?:ed)?\s/i;
/** More words than a thing is called by. */
const LONG_NAME = 5;

/** "Have breakfast in jeans", "pack a brush and get chargers": things done. */
const TELLS_DOING =
  /^(?:have|having|return|get(?:ting)? (?:ready|dressed)|go (?:to )?\w+ing|do (?:my |her )?(?:hair|make-?up|nails))\b|\band (?:get|do|take|put|bring|wear)\b|\bwear(?:ing)? \S/i;
/** "Finish packing and head out at 9", which no outfit is called. */
const DOES_AT =
  /^(?:finish|start|stop)(?:ing)? packing\b|^(?:(?:please|then|and|so|we|i)\s+)*(?:finish|head|leave|go|get|meet|drive|pack|start|pick|check|wake|eat|have|do|take|call|shower|stop|be|need to|have to)\b.*(?:\b(?:at|by|around) (?:\d|noon|midnight)|\d\s?[ap]\.?m\b)/i;
/** "Pack all the sweaters", which are on the list. */
const PACKS_ALL =
  /^(?:(?:please|now|just)\s+)*pack(?:ing)? (?:everything|all|both)\b/i;
const WHEN =
  "(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|today|tonight|tomorrow|morning|afternoon|evening|night|breakfast|brunch|lunch|dinner)(?:'s)?";
const ONLY_WHEN = new RegExp(`^(?:the )?${WHEN}(?: ${WHEN})*(?:$|:)`, "i");
/** "For the hike" or "Friday dinner", said before what is worn there. */
const isWhatFor = (name: string) =>
  ONLY_WHEN.test(name) ||
  /^(?:for|to) \S|\boutfit\b/i.test(name) ||
  (/^(?:on|at) \S/i.test(name) && !isPiece(name));

/** "Black boots, a zorbtron" is what the line for things is there for. */
function isPlainList(text: string, told: Meant[]): boolean {
  if (SPEAKS.test(text) || /[.!?]\s+\S/.test(text)) return false;
  if (TELLS_DOING.test(text)) return false;
  const things = parseQuickAdd(text);
  const isAnyWorn = things.some(({ name }) => isPiece(name));
  if (isAnyWorn && things.some(({ name }) => isWhatFor(name))) return false;
  // "Grab my journal and pens" may be two, and "salt and pepper" is one.
  const isSpoken = withoutTalk(text) !== text.trim();
  const isShort = ({ name }: { name: string }) =>
    name.split(/\s+/).length <= LONG_NAME &&
    !(isSpoken && /\s(?:and|&)\s/i.test(name));
  // A thing nobody knows could be a plan too, and here it is a thing.
  return (
    things.every(isShort) &&
    told.every(({ may }) => may.length === 0 || namesOnly(may))
  );
}
/** "Hat and gloves for skating" are to pack. For a dinner they are worn. */
function isToWear(text: string, around: Around): boolean {
  if (!dressedFor(text)) return false;
  if (asDressed(text, true) !== text) return true;
  if (/^(?:for|to) | with /i.test(text)) return true;
  const [, what = ""] = text.match(/ (?:for|to) ([^,]+)$/i) ?? [];
  return saysWhen(signsIn(what, around));
}

/** Somebody telling of clothes, and not what an outfit is called. */
const OF_CLOTHES =
  /\b(?:i|i'm|i've|i'll|we|we're|we've|we'll|more|another|instead|swap|replace)\b|^(?:add|pack|unpack|remove|bring|take|put|wear|have|get|return|change(?! of\b))(?![-\w])|^(?:drop|make)(?: off| on| out)? (?:the|my|her|his|an?|some|one|both)\b/i;
const NAMES_WHEN = new RegExp(`\\b${WHEN}\\b`, "i");

/**
 * An outfit is given a name there, unless it is said what is worn, what is
 * packed, or what is to be changed about a piece.
 */
function isSaidOfClothes(text: string, told: Meant[]): boolean {
  if (asAllPacked(text) !== text || DOES_AT.test(text)) return true;
  const isDone = (one: Meaning) =>
    /^(?:wear|restyle|change)$/.test(one.do) ||
    (one.do === "pack" && (one.isPacked !== undefined || Boolean(one.bag)));
  if (told.some(({ may }) => may.some(isDone))) return true;
  const words = text.split(/[\s,.]+/);
  const pieces = words.filter(isPiece).length;
  // "Dinner at Joe Beef red dress and boots" says when, and what is worn.
  const saysWhatFor = NAMES_WHEN.test(text) || /^(?:for|to) \S/i.test(text);
  if (pieces > 1 && saysWhatFor) return true;
  const isTold = OF_CLOTHES.test(text) || TELLS_DOING.test(text);
  return isTold && (pieces > 0 || words.some(isKnownThing));
}
const namesOnly = ([first, ...more]: Meaning[]) =>
  first.do === "wear" ||
  first.do === "plan" ||
  (first.do === "pack" && !first.isPacked && !first.bag) ||
  more.some((one) => one.do === "plan");

/**
 * Whether a line tells more than the one plan it is typed as, or something
 * other than what it is typed into. A plain plan stays one Enter; a sentence
 * the rules could only take over as it stands is better read by the model.
 */
export function isTelling(
  typed: string,
  into: "plan" | "pack" | "look",
  around: Around,
): boolean {
  // An iPhone writes "We’re" where a keyboard has "We're".
  const text = typed.replace(/[’‘]/g, "'");
  // "Two scarves, no wait, three" is nobody's name for a thing or a plan.
  if (into !== "look" && asCorrected(text) !== text) return true;
  if (into !== "look" && inOrder(text) !== text.trim()) return true;
  // "Done packing, except my hat" is no thing with a long name.
  if (into !== "look" && asAllPacked(text) !== text) return true;
  // "Leave the hat out for the morning", "swap the hat and the beret".
  if (inPlainWords(text).turns.length > 0) return true;
  // "Black boots, 3 sweaters" is what the line for things is for.
  // But "the dress with heels and a scarf for dinner" is a look for it.
  if (into === "pack" && isToWear(text, around)) return true;
  // "A round brush to the suitcase" says where it goes.
  if (into === "pack" && INTO_BAG.test(text)) return true;
  if (into === "pack" && PACKS_ALL.test(text)) return true;
  if (into === "plan" && pieceFor(text)) return true;
  // Typed as a plan it would be called "Bought tickets".
  if (into === "plan" && hasTickets(text)) return true;
  if (into !== "look" && onlyThings(text)) return into === "plan";
  if (!/\s/.test(text.trim())) {
    return into === "plan" && couldBeBrought(text) !== null;
  }
  const told = readTold(inFullFor(into, text), around);
  const [first] = told;
  if (!first) {
    // "That's everything for now" is no plan either.
    const said = withoutFillers(text);
    return into === "plan" && (NO_PLAN.test(said) || THINKS.test(said));
  }
  if (told.some(isPutToTrip)) return true;
  if (into === "look") return isSaidOfClothes(text, told);
  if (into === "pack") return !isPlainList(text, told);
  if (told.length > 1) return told.some(({ may }) => may.length > 0);
  const [only, other] = first.may;
  if (other) return true;
  return only && only.do !== "plan" ? true : !isPlainPlan(text, around);
}

/**
 * Whether several plans are told and no word says on which day the first one
 * is. Read once with each of two days in view: it lands on both.
 */
export function leavesDayOpen(text: string, around: Around): boolean {
  const { days } = around;
  if (days.length < 2) return false;
  return days.slice(0, 2).every((near) => {
    const on = { ...around, near };
    // After "move the spa to 2" it is the day of the spa.
    // After "the boots for skating" it is the day of the skating.
    const first = readTold(text, on)
      .flatMap(({ may }) => may.slice(0, 1))
      .find(
        (one) =>
          /^(?:plan|change|book|reach)$/.test(one.do) ||
          (one.do === "wear" && one.plan),
      );
    if (first?.do !== "plan") return false;
    const from = { ...on, near: first?.near ?? near };
    return readDay(first.line, from).day === null && from.near === near;
  });
}

/** Nothing but questions, with an answer or not: there is nothing to save. */
export function isAsking(text: string, around: Around): boolean {
  const told = readTold(text, around);
  return told.length > 0 && told.every(isPutToTrip);
}

/** "Everything is packed except my charger", and nothing beside it. */
function isAllOfIt(text: string, around: Around): boolean {
  const [only, more] = readTold(text, around);
  const [one, other] = only?.may ?? [];
  return (
    !more && !other && one?.do === "pack" && isPlainlyAll(one.things, one.bag)
  );
}

/** What the rules are sure of, so nobody has to wait for the model. */
export const isSure = (text: string, around: Around) =>
  isAsking(text, around) ||
  isAllOfIt(text, around) ||
  takesHome(text)?.length === 1 ||
  (onlyThings(text) !== null && asked(text.trim()) === null);

/** What a seller writes, and nobody says to their own calendar. */
const LETTER =
  /\b(?:your|you're|dear|hello|unsubscribe|receipt|invoice|e-?ticket)\b|https?:|\S@\S/i;
const MINE = /\b(?:i|i'm|i've|i'll|we|we're|we've|we'll|my|our|let's|us)\b/i;
/** A letter is in many short lines, and what was said is in one or a few. */
const LINES = 6;

/**
 * True for a paragraph somebody said about their own trip, as a dictation app
 * pastes it. It can name a hotel, a date and an hour like a booking does.
 */
export const isInOwnWords = (text: string) =>
  MINE.test(text.replace(/[’‘]/g, "'")) &&
  !LETTER.test(text) &&
  text.trim().split(/\n+/).length <= LINES;

/** Stands in no sentence about one's own trip. */
const ONLY_IN_LETTERS =
  /\b(?:dear|unsubscribe|receipt|invoice|e-?ticket)\b|\bthank(?:s| you) for (?:your|booking|choosing|staying)\b|https?:|\S@\S/i;
/** Stands in one now and then, but not in that many lines. */
const IN_BOOKINGS =
  /\b(?:confirmation|reservation|booking|itinerary|total)\b|[$€£] ?\d/i;

/**
 * True for a letter or a booking that was copied whole. Such a text is read
 * on the phone and by the rules, and never goes to the model.
 */
export const isLetter = (text: string) =>
  ONLY_IN_LETTERS.test(text) ||
  (text.trim().split(/\n+/).length > LINES &&
    (LETTER.test(text) || IN_BOOKINGS.test(text)));
