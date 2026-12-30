/**
 * Gives a plan that was said in a whole sentence a short, clear name, by one
 * rule for the whole app: what it is, then where, in two to five words, with
 * no verb in front and no day or hour. "Take train from Albany to Lakeport and
 * arrive at 4:10" is "Train to Lakeport", and nothing she said is lost: what
 * leaves the name goes into the plan's notes.
 *
 * A verb stays where it is what the plan is about, "Pick up skis" and "Meet
 * Jenna", and in what is a name already, "Go Skate Boston". The model that
 * reads whole paragraphs is told the same rule in telling/by-model.ts.
 */
import { guessActivityCategory } from "@/features/itinerary/quick-add";
import type { ActivityCategory } from "@/lib/database.types";
import { eatenAt, lookedAt, mealAt, standardPart } from "./parts";

const tidy = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .replace(/ (?=[,;.])/g, "")
    .replace(/^[\s,;:]+|[\s,;:]+$/g, "")
    .trim();
const lift = (text: string) =>
  text ? text[0].toUpperCase() + text.slice(1) : text;

/** What was left out of a name, as sentences for the notes. */
export const notesOf = (asides: string[]): string | null =>
  asides
    .map((one) => lift(tidy(one)).replace(/\.$/, ""))
    .filter(Boolean)
    .join(". ") || null;

const MEAL = "(?:breakfast|brunch|lunch|dinner|supper)";
const DRINK = "(?:coffee|drinks?|cocktails?|dessert|hot chocolate|ice cream)";
const CLOCK =
  "(?:noon|midnight|\\d{1,2}(?::\\d\\d)?(?:\\s?[ap]\\.?m\\b\\.?)?)(?![\\d:])";
const PHOTOS = "(?:photos?|pictures?|pics?|selfies?)";
/** "Nice pictures", and "you pictures", as a phone sometimes hears it. */
const SOME_PHOTOS = `(?:(?:you|us|some|(?:a )?few|a couple of|lots of|more|cute|pretty|nice|good|great|fun|our|the)\\s+)*${PHOTOS}\\b`;
const TAKE = "(?:tak(?:e|ing)|get(?:ting)?|snap(?:ping)?|do(?:ing)?)";

/** What is said beside the plan and goes on to the end of the sentence. */
const REASONS = [
  "(?:because|'cause|since (?:it|[Ii]|we|that|the)\\b|in case|unless|(?:but )?(?:only )?if (?!not\\b))",
  "(?:so|so that|and) (?:that )?(?:[Ii]|we|it|they|the|there)(?:'ll|'d| will| can| have to| need| get)\\b",
  "(?:it's|it is|they're|they are|that's|it'll|[Ii] heard|[Ii] think|[Ii] hope)\\b",
  "before (?:it|they|we|[Ii]|the)\\b",
  "which (?:is|are|has|will)\\b",
].join("|");
/** Smaller things to do with it. They end where a comma or an hour is. */
const BESIDE = [
  "meet(?:ing)? (?:up )?(?:at|in|by|there|outside)\\b[^,]*",
  "bring(?:ing)? [^,]+",
  "under (?:the name |my name|our name|\\p{L}+'?s? name)[^,]*?(?= at \\d| on |,|$)",
  "for (?:\\d+|two|three|four|five|six|seven|eight|nine|ten)(?: of us| people| persons| adults| guests)\\b",
  `(?:and )?${TAKE} ${SOME_PHOTOS}[^,]*`,
].join("|");
const REASON = new RegExp(`[\\s,]+(?=(?:${REASONS}))(.+)$`, "u");
const SMALL = new RegExp(`[\\s,]+(?=(?:${BESIDE}))(${BESIDE})`, "u");
const HAS_CLOCK = new RegExp(`\\b(?:at|by|from)\\s+${CLOCK}`, "i");
const LAST_CLOCK = new RegExp(`\\s+at\\s+${CLOCK}\\s*$`, "i");

/** "Wake up at 7 AM and have breakfast": it is about the breakfast. */
const WAKING = new RegExp(
  `^((?:wak(?:e|ing)|get(?:ting)?) up)(\\s+(?:at|around|by)\\s+${CLOCK})?,?\\s+(?:and|then|and then|to)\\s+(?=(?:(?:have|get|eat|grab|go|do|take)\\s)?.*\\S)(.+)$`,
  "i",
);
/** "Set an alarm for 7 to get breakfast": the breakfast, and what wakes her. */
const ALARM = new RegExp(
  `^(?:(?:set|put)(?:ting)? )?(?:(?:an|the|my|our) )?alarm (?:at|for|to) (${CLOCK})[\\s,]+(?:(?:and|so|then|because|to|for|we|i|have to|need to|can|got to|gotta|the|our|my)\\s+)*(?=\\S)(.+)$`,
  "i",
);
/** What starts right when she is up. Anything else has an hour of its own. */
const FIRST_THING =
  /^(?:(?:have|get|eat|grab|make|do)\s+)?(?:(?:the|my|our|some|a)\s+)?(?:breakfast|coffee|ready|dressed|(?:watch )?(?:the )?sunrise|hair|makeup)\b/i;
/** "Find somewhere to have dinner" is a dinner that has no place yet. */
const FIND_FOOD = new RegExp(
  `^((?:find|look(?:ing)? for|search(?:ing)? for|pick|choose|figure out|see about)\\s+(?:(?:a|some|the|us)\\s+)*(?:(?:nice|good|cute|fun|cozy|quick)\\s+)*(?:place|spot|somewhere|something|restaurant|where)(?: (?:nice|good|cute|fun|cozy))?)\\s*(?:(?:to (?:eat|go|have|get)|for|we(?:'re| are)? (?:eat|eating|having))\\s*)*(?:(?:the|our)\\s+)?(${MEAL})?(?=$|[\\s,])(.*)$`,
  "i",
);
const TO_EAT = /\b(?:eat|restaurant)\b/i;
const LEAVING = new RegExp(
  `^(.+?),?\\s+(?:and\\s+)?((?:leave|leaving)(?: the \\w+| home| here)?)(\\s+(?:at|around|by)\\s+${CLOCK})(.*)$`,
  "i",
);
const JOURNEY =
  /\b(?:drive|driving|train|bus|coach|flight|fly|ferry|shuttle|uber|taxi|ride)\b/i;

/** "and arrive at 4:10 PM", for a line that never says when it leaves. */
const ARRIVES = new RegExp(
  `[\\s,]+(?:and\\s+)?(?:arriv(?:e|es|ing)|gets? (?:in|there)|getting (?:in|there)|lands?|landing)\\s+(?:there\\s+)?(?:at|around|by|about)\\s+(${CLOCK})(.*)$`,
  "i",
);

/** "Arriving in Lakeport at 4:10": where it goes, and when it gets there. */
const ARRIVES_IN = new RegExp(
  `[\\s,]+(?:and\\s+)?arriv(?:e|es|ing)\\s+(?:in|at)\\s+(?!\\d|noon|midnight)([^,]+?)\\s+(at|around|by)\\s+(${CLOCK})`,
  "i",
);
/** "After skiing get hot chocolate" is about the chocolate. */
const AFTER =
  /^((?:right |just )?after (?!(?:breakfast|lunch|dinner)\b)[^,]{3,40}?),?\s+(?:(?:we|i|let's|we'll|i'll)\s+)?(?=(?:get|have|go|take|grab|do|eat|stop|meet)\s)(.+)$/i;
/** "Be back at the hotel by 5": it is over there at five. */
const GET_THERE_BY = new RegExp(
  `^((?:get|be|go|head|return|make|check)\\b.*?)\\s+by\\s+(?=${CLOCK}(?!\\S))`,
  "i",
);

/** "Back at 5, change": what she does there, behind the hour. */
const THEN_RESTS = new RegExp(
  `(\\s(?:at|by|around)\\s+${CLOCK})[\\s,]+(?:and\\s+|to\\s+)?((?:change|rest|relax|shower|freshen up|unwind|nap)(?: .*)?)$`,
  "i",
);

export type Aside = {
  /** The words that say what and when. */
  line: string;
  /** What was said beside it, in the order it was said. */
  asides: string[];
  /** "4:10 PM", for a journey of which only the end is known. */
  arrives: string | null;
};

/**
 * Puts what is only said beside a plan out of the way before its hour is
 * read: "before they close at 6" is no plan at six.
 */
export function setAside(text: string): Aside {
  let line = text
    .replace(/[’‘]/g, "'")
    .replace(/(?<=\S)\s+(?:sometime|at some point)\b/i, "")
    .replace(ARRIVES_IN, (_, there, at, clock, index: number, all: string) => {
      const isSaid = /\bto\s/i.test(all.slice(0, index));
      return `${isSaid ? "" : ` to ${there}`} arriving ${at} ${clock}`;
    });
  if (!HAS_CLOCK.test(line.replace(GET_THERE_BY, "$1 "))) {
    line = line.replace(GET_THERE_BY, "$1 at ");
  }
  const asides: string[] = [];
  const [, after, then] = line.match(AFTER) ?? [];
  if (then) {
    asides.push(after);
    line = then;
  }

  const [, at, reasonFor] = line.match(ALARM) ?? [];
  if (at) {
    asides.push(`Alarm at ${at}`);
    const isThen = !HAS_CLOCK.test(reasonFor) && FIRST_THING.test(reasonFor);
    line = isThen ? `${reasonFor} at ${at}` : reasonFor;
  }
  const waking = line.match(WAKING);
  if (waking) {
    const [, up, at = "", rest] = waking;
    asides.push(up + at);
    line = HAS_CLOCK.test(rest) ? rest : rest + at;
  }
  // "Pick up skis before they close at 6": the hour is not when it is.
  const reason = line.match(REASON);
  const before = line.slice(0, reason?.index);
  // "See if the shop is open" is nothing without its "if".
  if (reason?.index && !isHalfSaid(before)) {
    const [said] = reason[1].match(LAST_CLOCK) ?? [];
    // "Hike if it's sunny at 2" says when after all.
    const isWhen =
      said &&
      !HAS_CLOCK.test(before) &&
      /^(?:(?:but )?(?:only )?if|because|'cause)/.test(reason[1]);
    asides.push(isWhen ? reason[1].slice(0, -said.length) : reason[1]);
    line = isWhen ? before + said : before;
  }
  for (let small = line.match(SMALL); small?.index; small = line.match(SMALL)) {
    asides.push(small[1].replace(/^and /, ""));
    line = `${line.slice(0, small.index)}${line.slice(small.index + small[0].length)}`;
  }
  const rests = line.match(THEN_RESTS);
  if (rests?.index) {
    asides.push(rests[2]);
    line = line.slice(0, rests.index) + rests[1];
  }
  const leaving = line.match(LEAVING);
  if (leaving && JOURNEY.test(leaving[1]) && !HAS_CLOCK.test(leaving[1])) {
    const [, journey, leave, at, rest] = leaving;
    if (/ /.test(leave)) asides.push(leave + at);
    line = journey + at + rest;
  }
  const arrival = line.match(ARRIVES);
  const journey = arrival ? line.slice(0, arrival.index) : line;
  if (arrival && !HAS_CLOCK.test(journey)) {
    asides.push(`Arrives at ${arrival[1]}`);
    return { line: journey + arrival[2], asides, arrives: arrival[1] };
  }
  return { line, asides, arrives: null };
}

/** Notes without "Arrives at 4:10 PM", for a plan that has it as its end. */
export function withoutArrival(notes: string | null): string | null {
  const rest = notes?.replace(ARRIVES_NOTE, "").replace(/\.\s*$/, "");
  return rest || null;
}
const ARRIVES_NOTE = new RegExp(
  `(?<=^|\\. )Arrives at ${CLOCK}(?:\\. |$)`,
  "i",
);

const KNOWN =
  /^(?:\w+ ){0,2}?(?:\w+ing\b|ski|snowboard|sled|skat|hik|spa\b|massage|tour|swim|shop|tubing|museum|galler|show\b|concert|movie|party|pool\b|walk|yoga|gym|sauna|game|church|hair|nails|facial|fireworks|market|gondola|lift|sleigh|carriage|horse|\w+ (?:ride|cruise)\b|nap\b|bath|class|lesson|coach\b)/i;
const WAY =
  /^(?:(?:the|a|an|our|my)\s+)?(?:coach|shuttle|bus|train|tram|trolley|streetcar|ferry|flight|taxi|cab|uber|lyft|gondola|boat)\b(?! (?:tours?|cruise|museum|show|party)\b)/i;
/** Starts a sentence and says nothing that the rest doesn't. */
const VERB =
  /^(?:(?:i|we)(?:'ll| will| want to| need to)? )?(?:go(?:ing)?(?: out)?(?: (?:to|for|on))?|try(?:ing)?(?: out)?|tak(?:e|ing)|hav(?:e|ing)|get(?:ting)?|grab(?:bing)?|do(?:ing)?|eat(?:ing)?|catch(?:ing)?|stop(?:ping)? for|head(?:ing)?(?: out)?(?: (?:to|for))|spend(?:ing)? (?:(?:the|a|all|our|my) )*(?:(?:whole|rest of the) )?(?:day|morning|afternoon|evening|night))\s+/i;
const ARTICLE = /^(?:the|a|an|some|our|my)\s+/i;
/** "Go skating" without its "go". "Go Skate Boston" is what a place is called. */
const without = (start: RegExp, words: string) => {
  const rest = words.replace(start, "");
  return /^[\p{Ll}\d]/u.test(rest) ? rest : words;
};
/** What is no doing on its own: "Get gas", "take a break", "get ready". */
const KEEPS_VERB =
  /^(?:(?:a|the)\s+)?(?:gas|break|ready|going|dressed|moving|started|home|back)\b/i;

export const PLACE_TO_SLEEP =
  "(?:lodge|hotel|inn|motel|hostel|resort|cabin|chalet|cottage|condo|airbnb|rental|house|room)";
const BACK =
  /^(?:(?:mak(?:e|ing) (?:my |our |the |a )?way|go(?:ing)?|get(?:ting)?|head(?:ing)?|walk(?:ing)?|com(?:e|ing)) back|return(?:ing)?|back)\s+(?:to\s+)?(?=\S)(.+)$/i;
/** "Get to the lodge", the first time or again: only she knows which. */
const TO_BED = new RegExp(
  `^(?:get(?:ting)?|go(?:ing)?|head(?:ing)?)\\s+to\\s+(?:(?:the|our|my)\\s+)?${PLACE_TO_SLEEP}\\b`,
  "i",
);
const RESTS =
  /[\s,]+(?:and\s+|to\s+)?(?=(?:rest|relax|chill|nap|unwind|change|shower|freshen|warm|hang|sleep|crash|settle)\b)(.+)$/i;
/** "Go back to change", with no word of where that is. */
const BACK_TO_REST =
  /^(?:(change|shower|freshen)|rest|relax|chill|nap|unwind|warm|crash)\b/i;
const READY =
  /^(.*?\b)(?:prepar(?:e|ing)|prep|get(?:ting)? ready|get(?:ting)? dressed)(?:\s+(for|to)\s+(.+))?$/i;
const CHECK_IN =
  /^[Cc]heck(?:ing)?[\s-]*in(?:to)?(?:\s+(?:to|at))?\s+(?:the\s+)?(?=\p{Lu})(.+)$/u;
/** "Check out, leave the keys in the box": what to do then is no name. */
const CHECK_AND =
  /^check(?:ing)?[\s-]*(in|out)(?:\s*[,;:]\s*(?:and\s+|but\s+)?|\s+(?:but\s+|and\s+(?=(?:leave|drop|return|hand|give|pay|ask|get|tell|call|text)\b)))(.+)$/i;
const RESERVED = new RegExp(
  `^((?:\\p{L}+\\s+)?(?:${MEAL}|spa|massage|table|${DRINK}))\\s+(?:reservations?|bookings?|appointments?)\\b`,
  "iu",
);
/** "Pine Lodge, not booked yet": it says how things stand, and no name. */
const SAYS_BOOKED =
  /[\s,]+(?:(?:and|but|is|it's|already|still|(not))\s+)*(?:booked|reserved)(?: already| yet)?$/i;
/** "Reservation for brunch" is a brunch reservation as well. */
const RESERVED_FOR = new RegExp(
  `^(?:a |our |the )?(?:reservations?|booking) (?:for|to have) (${MEAL}|${DRINK})\\b`,
  "i",
);
const STOP_FOR = new RegExp(
  `^(?:stop(?:ping)? (?:by|at|in|off at)|go(?:ing)? to|try(?:ing)?(?: out)?|hit(?: up)?|visit(?:ing)?) (.+?) for ((?:a |some )?(?:quick )?(?:${MEAL}|${DRINK}))$`,
  "i",
);
const MEET_FOR = new RegExp(
  `^meet(?:ing)?(?: up)?(?: with)? (.+?) for (?:a |some )?((?:quick )?(?:${MEAL}|${DRINK}))\\b(.*)$`,
  "i",
);
/** At the hotel, and no other hotel. */
const RESTING = /^(?:hang|relax|rest|chill|use|swim|stay in|sit)\b/i;
/** What a morning or an evening starts with, one thing after the other. */
const STEP =
  "(?:(?:wake|get|getting|waking) up|(?:take a |have a |quick )?shower|(?:get|getting) (?:ready|dressed|changed)|(?:do|fix) (?:my |our )?(?:hair|makeup|make-up)(?: and (?:hair|makeup|make-up))?|brush (?:my |our )?teeth|stretch|freshen up|change|pack up)";
const AND_THEN =
  "(?:\\s*,\\s*(?:and\\s+|then\\s+)?|\\s+(?:and\\s+)?(?:then\\s+)?)";
const ROUTINE = new RegExp(
  `^(${STEP}(?:${AND_THEN}${STEP})*)${AND_THEN}(?=(?:have|get|eat|grab|make|check)\\s)(.+)$`,
  "i",
);
export const isStep = (words: string) =>
  new RegExp(`^${STEP}$`, "i").test(tidy(words));
const JUST_PHOTOS = new RegExp(
  `^(?=${TAKE}|you |us |some |a few |few |cute |nice |pretty )(?:${TAKE}\\s+)?((?:(?:you|us|some|(?:a )?few|a couple of|lots of|more|our|the)\\s+)*)((?:(?:cute|pretty|nice|good|great|fun)\\s+)*)${PHOTOS}\\b(.*)$`,
  "i",
);

/** A name of up to about this many letters is seen whole on a phone. */
const ENOUGH = 32;
const MOST = 48;
/** Tried in this order while a name is still long. */
const UP_TO = "(?:(?! (?:at|in|on|for|near|after|before|to) ).)*";
const EXTRAS = [
  new RegExp(
    `(?<!^(?:meet|hang|catch|play)\\b.*)[\\s,]+(with (?:my|our|the|some|everybody|everyone|all|\\p{Lu})${UP_TO})`,
    "iu",
  ),
  new RegExp(`[\\s,]+(in my ${UP_TO})`, "iu"),
  /[\s,]+(after .*|before .*|until .*)$/u,
  /[\s,]+(to (?:see|explore|get|watch|pick|find|check|look|celebrate|try)\b.*)$/u,
  /[\s,]+(for (?:the|my|our|a|some|his|her|their)\b.*)$/u,
];
const ALWAYS = [
  /[\s,]+(around (?:sunset|sunrise|golden hour))\b/iu,
  /[\s,]+(until \d[^,]*)$/iu,
  // When it is, beside something else: "Drinks before the show".
  /[\s,]+((?:right |just |straight )?(?:after|before) (?!part(?:y|ies)\b)\p{L}.*)$/u,
  // Somewhere is no place yet.
  /[\s,]+((?:somewhere|someplace)(?! (?:nice|good|cute|fun|warm|fancy)\b).*)$/iu,
];

export type Short = {
  title: string;
  /** What kind of plan it is after all, where the sentence misled. */
  category: ActivityCategory;
  asides: string[];
  /** Left out where nothing was said of it. */
  isReserved?: boolean;
};

/** The name of a plan, from the whole of what was said it is. */
export function shorten(
  said: string,
  category: ActivityCategory,
  /** The hour it is at, in minutes, if one was said. */
  minutes: number | null = null,
): Short {
  const short: Short = {
    title: said,
    category,
    asides: [],
  };
  const leave = (pattern: RegExp) => {
    const match = short.title.match(pattern);
    if (!match?.index) return;
    short.asides.push(match[1]);
    short.title = tidy(short.title.replace(match[0], ""));
  };

  const [says, not] = said.match(SAYS_BOOKED) ?? [];
  if (says && says.length < said.length) {
    const rest = shorten(tidy(said.slice(0, -says.length)), category, minutes);
    return { ...rest, isReserved: !not };
  }

  const [, finding, meal, more] = said.match(FIND_FOOD) ?? [];
  if (finding && (meal || TO_EAT.test(said))) {
    const name = meal ?? mealAt(minutes) ?? "Somewhere to eat";
    return {
      title: lift(tidy(`${name.toLowerCase()}${more}`)),
      category: "food",
      asides: [finding],
    };
  }

  const [, stay] = said.match(CHECK_IN) ?? [];
  if (stay) return { ...short, title: lift(tidy(stay)), category: "lodging" };

  const [, side, thing] = said.match(CHECK_AND) ?? [];
  if (thing) {
    const title = `Check ${side.toLowerCase()}`;
    return { ...short, title, category: "lodging", asides: [lift(thing)] };
  }

  const part = standardPart(said);
  if (part) {
    const { title, aside } = part;
    return { ...short, ...part, title, asides: aside ? [aside] : [] };
  }

  const photos = said.match(JUST_PHOTOS);
  if (photos) {
    const [, , look, rest] = photos;
    const title = lift(tidy(`${look}photos${rest}`));
    return trimmed({ ...short, title, category: "photo" });
  }

  const [, to] = said.match(BACK) ?? [];
  const [rests, changes] = to?.match(BACK_TO_REST) ?? [];
  if (rests) {
    const title = changes ? "Getting ready" : "Rest";
    return { ...short, title, category: "downtime", asides: [said] };
  }
  if (to || TO_BED.test(said)) {
    if (to) short.title = /^home\b/i.test(to) ? `Back ${to}` : `Back to ${to}`;
    leave(RESTS);
    return trimmed({ ...short, category: "travel" });
  }

  const routine = said.match(ROUTINE);
  if (routine) {
    // "Wake up, get ready, get breakfast" is one breakfast, with its steps.
    const [, steps, last] = routine;
    const main = shorten(lift(last), guessActivityCategory(last));
    return { ...main, asides: [steps, ...main.asides] };
  }
  const ready = said.match(READY);
  if (ready) return trimmed(gettingReady(short, ready));
  const stop = said.match(STOP_FOR);
  if (stop) short.title = lift(`${without(ARTICLE, stop[2])} at ${stop[1]}`);
  const met = said.match(MEET_FOR);
  if (met) {
    const [, who, what, rest] = met;
    short.title = lift(tidy(`${what} with ${who}${rest}`));
    short.category = guessActivityCategory(short.title);
  }
  short.title = lift(
    short.title
      .replace(/^(?:just|probably|also)\s+/i, "")
      // "The tour comes at 3" is the tour.
      .replace(/(?<=\p{L}{2,})\s+(?:comes?|starts?|begins?)$/iu, ""),
  );
  leave(/\s+(after(?:wards?)?|later|as well|too)$/i);
  if (category === "lodging" && RESTING.test(short.title)) {
    short.category = "downtime";
  }

  const eaten = eatenAt(short.title, minutes);
  if (eaten) {
    short.title = eaten;
    short.category = "food";
  }
  const looked = lookedAt(short.title);
  if (looked) {
    short.title = lift(without(ARTICLE, looked));
    // "Check out the old mill" is no leaving, and a lodge may be looked at.
    if (short.category === "lodging") short.category = "activity";
  }
  const bare = without(VERB, short.title);
  if (bare !== short.title && !KEEPS_VERB.test(bare) && isDoing(bare)) {
    short.title = lift(without(ARTICLE, bare));
    short.category = guessActivityCategory(short.title);
  }
  if (WAY.test(short.title)) short.category = "travel";
  if (short.category === "travel") {
    // "Train from Albany to Lakeport" is named for where it goes.
    const [, way, from, there] =
      short.title.match(/^(.+?) (from .+?) (to .+)$/i) ?? [];
    if (from) {
      short.asides.push(from);
      short.title = `${way} ${there}`;
    }
  }
  short.title = lift(short.title.replace(RESERVED_FOR, "$1 reservation"));
  const reserved = short.title.match(RESERVED);
  if (reserved) {
    short.isReserved = true;
    const rest = short.title.slice(reserved[0].length);
    short.title = tidy(`${reserved[1]}${rest}`);
  }
  return trimmed(short);
}

const isDoing = (words: string) =>
  WAY.test(words) ||
  guessActivityCategory(words) === "food" ||
  KNOWN.test(without(ARTICLE, words)) ||
  new RegExp(`^(?:[\\p{L}']+\\s+){0,3}${MEAL}\\b`, "iu").test(words) ||
  new RegExp(`^(?:[\\p{L}']+\\s+){0,2}${DRINK}\\b`, "iu").test(words);

/** "Get ready for dinner" is no dinner, and "to explore" is what for. */
function gettingReady(short: Short, ready: RegExpMatchArray): Short {
  const [, first, link, what = ""] = ready;
  const [, meal, where] =
    what.match(
      new RegExp(`^(?:the |our |my )?((?:\\p{L}+ )?${MEAL})\\b(.*)$`, "iu"),
    ) ?? [];
  const start = tidy(first);
  const isDressed = /dressed/i.test(short.title);
  // "Nap and get ready", but "Getting ready" where that is all of it.
  const getting = `${start ? "get" : "getting"} ${isDressed ? "dressed" : "ready"}`;
  const title =
    link === "for" && what
      ? `${start} ${getting} for ${meal ?? what}`
      : `${start} ${getting}`;
  const aside =
    link === "to" ? `To ${what}` : meal && tidy(where) ? `${meal}${where}` : "";
  return {
    ...short,
    title: lift(tidy(title)),
    category: "downtime",
    asides: aside ? [aside] : [],
  };
}

/** Takes what is beside the point out of a name that is still long. */
function trimmed(short: Short): Short {
  const asides = [...short.asides];
  let { title } = short;
  const take = (pattern: RegExp) => {
    const match = title.match(pattern);
    // One word is left at least that says what it is.
    if (!match?.index || match.index < 4) return;
    // "Lunch somewhere" is open where, and needs no note to say so.
    if (!/^some(?:where|place)$/i.test(match[1])) asides.push(match[1]);
    title = tidy(title.replace(match[0], " "));
  };
  for (const pattern of ALWAYS) take(pattern);
  for (const pattern of EXTRAS) if (title.length > ENOUGH) take(pattern);
  if (title.length > MOST) {
    asides.push(title);
    const cut = title.slice(0, MOST - 4);
    title = tidy(cut.slice(0, cut.lastIndexOf(" ")))
      // Not left hanging: "Dinner with all of the".
      .replace(
        /(?:[\s,]+(?:and|or|the|a|an|of|to|at|in|on|for|with|from|by|our|my|all|some))+$/i,
        "",
      );
  }
  return { ...short, title, asides };
}

const BARE_VERB =
  /^(?:i|we|let's|and|then|so|to|the|a|an|go|going|take|taking|get|getting|do|doing|have|having|make|making|return|returning|head|heading|leave|check|check into|check in to|pick|pick up|drop off|stop|stop at|stop for|meet|meet up|meet with|meet up with|visit|see|watch|try|eat at|go to|go back to|get to|get back to|head to|do some|i want to|we want to|we're going to|i'm going to)(?: (?:the|a|an|our|my|some))?$/i;

/** "Go to the" is only the start of a sentence that was sent too early. */
export const isHalfSaid = (text: string) => BARE_VERB.test(tidy(text));
