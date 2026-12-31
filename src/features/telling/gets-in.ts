/**
 * "The coach arrives Saturday at 6:10" says when it gets in, and nothing about
 * when it leaves. An AI is asked to say so in the note, and at times hands the
 * hour over as when it leaves or ends. Taken for that, somebody would be at
 * the stop hours too late.
 */
import { notesOf, shorten } from "@/features/add-plan/shorten";
import {
  guessActivityCategory,
  parseQuickActivity,
} from "@/features/itinerary/quick-add";
import { travelModeIn } from "@/features/travel/modes";
import { formatTime } from "@/lib/dates";
import { tellingWords } from "./left-out";
import { plainTimes } from "./spoken";

type Read = {
  what: string;
  startsAt: string | null;
  endsAt: string | null;
  note: string | null;
};

const AT = "(?:at|by|around|about)\\s+";
const EXACT =
  "\\d{1,2}(?::\\d\\d(?:\\s?[ap]\\.?m\\b)?|\\s?[ap]\\.?m\\b)|noon|midday|midnight";
const HOUR = `${EXACT}|\\d{1,2}`;
/** An hour, and not the 12 of "bus 12", "about 12 minutes" or "January 12". */
const AN_HOUR = new RegExp(
  `\\b(?:${AT}(${HOUR})|(${EXACT}))(?![\\d:]|[\\s-]?(?:min|h(?:ou)?rs?\\b|days?\\b))`,
  "i",
);
/** "Gets in 6", where nothing else in it is an hour. */
const BARE_HOUR = /^\s+(?:\w+day\s+)?(\d{1,2})(?![\d:])/i;
const RIDE =
  "(?:coach|bus|train|shuttle|ferry|boat|flight|plane|tram|taxi|cab)";
/** Not "get in the taxi", "get back on the bus" or "at the docks". */
const GETS_IN = new RegExp(
  "\\b(?:arriv(?:es?|ing|al)|" +
    "(?:gets?|getting)(?: us| me)? (?:in(?:to)?(?! (?:the|an?|our|my)\\b)|back(?! (?:on|in(?:to)?) (?:the|an?|our|my)\\b)|home)|" +
    `gets(?: us| me)? (?:there|to(?! (?:the|our|my) ${RIDE}\\b))|` +
    "(?:pulls?|pulling|rolls?|rolling) in(?:to)?|due (?:in(?:to)?|back)|" +
    "touch(?:es|ing)? down|lands?|landing|reach(?:es|ing)?|" +
    "(?<!\\bthe )docks|(?<=\\bwe )dock)\\b",
  "i",
);
const SETS_OFF = /\b(?:leav(?:es?|ing)|depart\w*|sets? off|sets? out)\b/i;
/** "Once we arrive at 3", but not "not sure when it leaves, it arrives". */
const ONCE_THERE =
  /\b(?:after|once|when|until|before|as soon as)\b(?!.*\b(?:leav|depart|sets? o))/i;
/** "On arrival", "arrives at the stop at 9", "get back at 5 for the bus". */
const NOT_THE_JOURNEY = [
  /\b(?:on|upon|from|for)\s+(?:(?:the|our|my|your|their)\s+)?arrival/i,
  /\b(?:(?:arriv\w*|pulls? in)\s+(?:at|to)|gets to|pulls? into)\s+(?:(?:the|our|my)\s+)?(?:\w+\s+)?(?:station|stop|terminal|airport|gate|dock|pier)\b/i,
  new RegExp(
    `\\b(?:for|to (?:catch|take|get|make|meet))\\s+(?:the|our|my|an?|that)\\s+(?:\\w+\\s+)?(${RIDE})\\b`,
    "i",
  ),
  // "Watch the ferry that docks at 1": they are there to see it.
  new RegExp(
    `\\b(?:watch|see|meet)(?:ing)?\\s+(?:the|an?)\\s+(?:\\w+\\s+)?${RIDE}\\b`,
    "i",
  ),
];
const [, , FOR_A_RIDE] = NOT_THE_JOURNEY;
/** "Friday at 6:10 the coach gets in": the hour can come first. */
const HOUR_FIRST = new RegExp(
  `^(?:(?:on\\s+)?\\w+day,?\\s+)?(?:${AT})?(${HOUR}),?\\s+(?:(?:the|our|my|we|it)\\s+)?(?:${RIDE}\\s+)?$`,
  "i",
);
/** "At 1 PM, no wait, 2 PM": the hour that it is after all. */
const AFTER_ALL = new RegExp(
  "\\b(?:no|nope|sorry|oops|actually|i mean|scratch that|make (?:that|it)|wait(?! (?:for|until|till|at)\\b))" +
    "(?:[\\s,.]+(?:no|oh|wait|sorry|actually|i mean|make (?:that|it)|rather|it's|its|on|\\w+day))*" +
    `[\\s,.]+(?:${AT})?(${HOUR})(?![\\d:]|st|nd|rd|th)`,
  "i",
);
/** "Drive around until 4" ends then, and gets nowhere. */
const GOES_ON = /\b(?:until|till?)\b/i;

/** "Coach arrival", "Coach to arrivals": the coach, by another name. */
const ARRIVAL_IN_NAME =
  /(?<!\b(?:on|upon|after|before|from|for|at|the|our))\s+(?:to\s+)?arrivals?$/i;
/** "Lands Saturday at 6:10 PM", at the start of a note. */
const IN_NOTE = new RegExp(
  `^(?:arriv(?:es?|ing|al)|lands|gets (?:in|back|there)|pulls in|rolls in|docks|due (?:in|back)|touches down)(?:\\s+(?:on\\s+)?\\w+day)?\\s+(?:${AT})?(${HOUR})(?![\\d:])[.,;]?\\s*`,
  "i",
);

const isClock = (at: string | null) =>
  at !== null && /^([01]\d|2[0-3]):[0-5]\d$/.test(at);

/** Asked the way a new plan is, so that a "coach" is one too. */
export const isJourney = (what: string) =>
  shorten(what, guessActivityCategory(what), null).category === "travel";

/** "And", "then": from there on it is another thing that is told. */
const NEXT_THING = /\b(?:and|then|plus|but|after|until|till?)\b/i;
/** "Friday evening", and not the "morning flight" that lands at 1:05. */
const HALF_OF_DAY = new RegExp(
  `\\b(?:in the|at|this|today|tomorrow|\\w+day) (morning|afternoon|evening|night)\\b(?! (?:(?!the |our |my )\\w+ )?${RIDE}\\b)|\\b(tonight)\\b|\\b(afternoon|evening) ${RIDE}\\b`,
  "i",
);
/** "At 8", with the half of the day that is told beside it. */
function withItsHalf(hour: string, beside: string): string {
  const [, half, tonight, of] = beside.match(HALF_OF_DAY) ?? [];
  const said = half ?? tonight ?? of;
  if (!said || !/\d$/.test(hour)) return hour;
  const isLate = Number.parseInt(hour, 10) % 12 < 5 && /night/i.test(said);
  return `${hour} ${/morning/i.test(said) || isLate ? "am" : "pm"}`;
}

/** What is said to get in, and the hour of it, where that is what is told. */
export function arrivalIn(
  said: string,
): { before: string; verb: string; hour: string | null } | null {
  if (NOT_THE_JOURNEY.some((other) => other.test(said))) return null;
  const found = said.match(GETS_IN);
  if (found?.index === undefined) return null;
  const [verb] = found;
  const before = said.slice(0, found.index);
  if (ONCE_THERE.test(before)) return null;
  const [after] = said.slice(found.index + verb.length).split(SETS_OFF);
  const [, atHour, exact] = after.match(AN_HOUR) ?? [];
  const later = atHour ?? exact ?? after.match(BARE_HOUR)?.[1] ?? null;
  const [, first = null] = before.match(HOUR_FIRST) ?? [];
  // "Leaves at 2, arrives at 6:10": both are known, and not mixed up.
  if (!first && AN_HOUR.test(before)) return null;
  const hour = after.match(AFTER_ALL)?.[1] ?? first ?? later;
  if (!hour) return { before, verb, hour };
  const [own] = after.split(NEXT_THING);
  const beside = `${before.split(NEXT_THING).at(-1)} ${own}`;
  return { before, verb, hour: withItsHalf(hour, beside) };
}

/** Between commas too these take the hour back, and name nothing. */
const CORRECTS =
  /^(?:meant?|rather|correct\w*|hold|nope|whoops|wrong|bad|make|scratch|sorry)$/i;
function isAnotherThing(between: string): boolean {
  if (NEXT_THING.test(between) || SETS_OFF.test(between)) return true;
  const words = tellingWords(between).filter((word) => !CORRECTS.test(word));
  if (words.length !== 1) return words.length > 1;
  return /[,;]/.test(between) || guessActivityCategory(between) !== "activity";
}

type Arrival = NonNullable<ReturnType<typeof arrivalIn>>;

/**
 * Every hour that is told for getting in: two of "lands at 1 PM, or rather
 * 2 PM", in whatever words the first is taken back. With them, what was said
 * up to the last one.
 */
export function hoursOf(
  told: Arrival,
  /** From the words that say so to the end of the sentence. */
  said: string,
): { hours: string[]; words: string } {
  const found = said.match(GETS_IN);
  const start = (found?.index ?? 0) + (found?.[0].length ?? 0);
  const hours: string[] = [];
  let end = start;
  for (const one of said.slice(start).matchAll(new RegExp(AN_HOUR, "gi"))) {
    const at = start + one.index;
    if (hours.length > 0 && isAnotherThing(said.slice(end, at))) break;
    hours.push(one[1] ?? one[2]);
    end = at + one[0].length;
  }
  const isFirst = (hour: string) => onTheClock(hour) === onTheClock(hours[0]);
  // It was said before the ride, or it is plain which of them it is.
  if (!told.hour || !hours[0] || !isFirst(told.hour)) {
    return { hours: told.hour ? [told.hour] : [], words: said };
  }
  const others = hours.slice(1).filter((hour) => !isFirst(hour));
  return { hours: [told.hour, ...others], words: said.slice(0, end) };
}

/** Which of these hours an AI gave, as it wrote it. */
export function givenOf(
  hours: string[],
  { startsAt, endsAt, note }: Omit<Read, "what">,
): string | null {
  const noted = [...(note ?? "").matchAll(new RegExp(AN_HOUR, "gi"))].map(
    (one) => one[1] ?? one[2],
  );
  const known = new Set(hours.map(onTheClock));
  const given = [startsAt, endsAt, ...noted].filter((at) => at !== null);
  return given.find((at) => known.has(onTheClock(at))) ?? null;
}

/** The same hour of either half of the day is the same: she may not say. */
export function onTheClock(hour: string): string {
  const [, hours, minutes = "0"] = hour.match(/^(\d+)(?::(\d+))?/) ?? [];
  // Noon and midnight have no number.
  return hours ? `${Number(hours) % 12}:${Number(minutes)}` : "0:0";
}

/** 1:05 told before a taxi at 13:30 is 13:05. */
function justBefore(hour: string, next: string | null): string | null {
  const [hours, minutes] = onTheClock(hour).split(":").map(Number);
  const at = (half: number) =>
    `${String(hours + half).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return next ? ([at(12), at(0)].find((one) => one <= next) ?? null) : null;
}

/**
 * "5:15 pm" as "17:15". Where the half of the day isn't said, it is the one
 * before what is told next, or else the one that any line would get. Null for
 * midnight, which could be of the day before it or after it.
 */
export function clockOf(hour: string, next: string | null = null) {
  // "At 14", and no hour at all in "at 45 Main Street".
  if (/^(?:1[3-9]|2\d|[3-9]\d)\b/.test(hour)) {
    const at = hour.includes(":") ? hour : `${hour}:00`;
    return isClock(at) ? at : null;
  }
  if (midnightIn(hour)) return null;
  const usual = () => parseQuickActivity(`Ride at ${hour}`)?.start_time;
  return onADay(hour) ?? justBefore(hour, next) ?? usual()?.slice(0, 5) ?? null;
}

export const midnightIn = (hour: string) =>
  /^midnight$/i.test(hour) ? hour : null;

/** What a journey says of which only this is known, "17:15" or "midnight". */
export const arrivesAt = (at: string) =>
  `Arrives at ${/^(?:00:00|midnight)$/i.test(at) ? "midnight" : formatTime(at)}`;

/** What says that it gets in, taken out: the hour beside it says it too. */
export const withoutGettingIn = (said: string) =>
  said
    .replace(GETS_IN, " ")
    .replace(/\b(?:is |are )?supposed to\b/i, " ")
    .replace(/\bplane\b/i, "flight");

export const LANDS = /\b(?:land(?:s|ing)?|touch(?:es|ing)? down)\b/i;
/** Whether what was said is of this one: a shuttle waits for the coach. */
export function isOfThis(what: string, said: string): boolean {
  const at = said.search(LANDS);
  // "We land at 3, then a taxi" is of a flight, and "the ferry lands" isn't.
  const first =
    at < 0 ? travelModeIn(said) : (travelModeIn(said.slice(0, at)) ?? "plane");
  const own = travelModeIn(what);
  // "Travel home" names no way of travelling: it is the one that was told.
  return !first || !own || first === own;
}

/** "9:30 AM" as a model writes an hour, "09:30". */
function onADay(hour: string): string | null {
  if (/^(?:noon|midday)$/i.test(hour)) return "12:00";
  const [, hours, minutes = "00", half] =
    hour.match(/^(\d+)(?::(\d+))?\s?([ap])m?/i) ?? [];
  if (!half) return null;
  const past = (Number(hours) % 12) + (/p/i.test(half) ? 12 : 0);
  return `${String(past).padStart(2, "0")}:${minutes}`;
}

/**
 * "We arrive at 9:30 for the coach" is when they are there to get on it. Taken
 * for when the coach gets in, they would come hours too late.
 */
function isThereFor(what: string, said: string): boolean {
  const [, ride] = said.match(FOR_A_RIDE) ?? [];
  const own = travelModeIn(what);
  return Boolean(ride) && own !== null && travelModeIn(ride) === own;
}

/** What an AI read of a journey, with when it gets in where that belongs. */
export function withItsArrival<R extends Read>(read: R, said: string): R {
  if (!isJourney(read.what)) return read;
  const isNamedSo =
    ARRIVAL_IN_NAME.test(read.what) && !/\barrivals\b/i.test(said);
  const what = isNamedSo ? read.what.replace(ARRIVAL_IN_NAME, "") : read.what;
  const starts = isClock(read.startsAt) ? read.startsAt : null;
  const ends = isClock(read.endsAt) ? read.endsAt : null;
  if (starts && ends && starts !== ends) return { ...read, what };
  const [inNote, hourInNote] = read.note?.match(IN_NOTE) ?? [];
  const rest = read.note?.slice(inNote?.length ?? 0) ?? "";
  if (!starts && isThereFor(what, said)) {
    const at = ends ?? (hourInNote ? onADay(hourInNote) : null);
    if (at)
      return { ...read, what, startsAt: at, endsAt: null, note: rest || null };
  }
  const plain = plainTimes(said);
  const told = isOfThis(what, said) ? arrivalIn(plain) : null;
  const { hours } = told ? hoursOf(told, plain) : { hours: [] };
  if (starts && !isNamedSo) {
    if (!givenOf(hours, { ...read, endsAt: null, note: null })) return read;
  }
  // Of two hours, and none of them given, none is made the one.
  const theirs = hours.length === 1 ? hours[0] : null;
  if (!starts && GOES_ON.test(said)) return { ...read, what };
  const at = starts ?? ends;
  const known = hourInNote ?? theirs;
  const gets = at ?? (known && (clockOf(known) ?? midnightIn(known)));
  if (!gets) return { ...read, what };
  const note = notesOf([arrivesAt(gets), rest]);
  return { ...read, what, startsAt: null, endsAt: null, note };
}
