/**
 * "The coach arrives Saturday at 6:10" says when it gets in, and nothing about
 * when it leaves. An AI is asked to say so in the note, and at times hands the
 * hour over as when it leaves or ends. Taken for that, somebody would be at
 * the stop hours too late.
 */
import { notesOf, shorten } from "@/features/add-plan/shorten";
import { guessActivityCategory } from "@/features/itinerary/quick-add";
import { travelModeIn } from "@/features/travel/modes";
import { formatTime } from "@/lib/dates";
import { plainTimes } from "./spoken";

type Read = {
  what: string;
  startsAt: string | null;
  endsAt: string | null;
  note: string | null;
};

const AT = "(?:at|by|around|about)\\s+";
const EXACT =
  "\\d{1,2}(?::\\d\\d(?:\\s?[ap]\\.?m\\b)?|\\s?[ap]\\.?m\\b)|noon|midnight";
const HOUR = `${EXACT}|\\d{1,2}`;
/** An hour, and not the 12 of "bus 12" or the 3 of "January 3". */
const AN_HOUR = new RegExp(`\\b(?:${AT}(${HOUR})|(${EXACT}))(?![\\d:])`, "i");
/** "Gets in 6", where nothing else in it is an hour. */
const BARE_HOUR = /^\s+(?:\w+day\s+)?(\d{1,2})(?![\d:])/i;
const RIDE =
  "(?:coach|bus|train|shuttle|ferry|boat|flight|plane|tram|taxi|cab)";
/** Not "get in the taxi" or "get back on the bus": they set off then. */
const GETS_IN = new RegExp(
  "\\b(?:arriv(?:es?|ing|al)|" +
    "(?:gets?|getting)(?: us| me)? (?:in(?:to)?(?! (?:the|an?|our|my)\\b)|back(?! (?:on|in(?:to)?) (?:the|an?|our|my)\\b)|home)|" +
    `gets(?: us| me)? (?:there|to(?! (?:the|our|my) ${RIDE}\\b))|` +
    "(?:pulls?|pulling) in(?:to)?|due (?:in(?:to)?|back)|touch(?:es|ing)? down|" +
    "lands?|landing|reach(?:es|ing))\\b",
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
    `\\b(?:for|to (?:catch|take|get|make|meet))\\s+(?:the|our|my|an?|that)\\s+(?:\\w+\\s+)?${RIDE}\\b`,
    "i",
  ),
];
/** "Drive around until 4" ends then, and gets nowhere. */
const GOES_ON = /\b(?:until|till?)\b/i;

/** "Coach arrival", "Coach to arrivals": the coach, by another name. */
const ARRIVAL_IN_NAME =
  /(?<!\b(?:on|upon|after|before|from|for|at|the|our))\s+(?:to\s+)?arrivals?$/i;
/** "Lands Saturday at 6:10 PM", at the start of a note. */
const IN_NOTE = new RegExp(
  `^(?:arriv(?:es?|ing|al)|lands|gets (?:in|back|there)|pulls in|due (?:in|back)|touches down)(?:\\s+(?:on\\s+)?\\w+day)?\\s+(?:${AT})?(${HOUR})(?![\\d:])[.,;]?\\s*`,
  "i",
);

const isClock = (at: string | null) =>
  at !== null && /^([01]\d|2[0-3]):[0-5]\d$/.test(at);

/** Asked the way a new plan is, so that a "coach" is one too. */
const isJourney = (what: string) =>
  shorten(what, guessActivityCategory(what), null).category === "travel";

/** The hour that was said for getting in, as it was said. */
function saidToGetIn(said: string): string | null {
  if (NOT_THE_JOURNEY.some((other) => other.test(said))) return null;
  const found = said.match(GETS_IN);
  if (found?.index === undefined) return null;
  const before = said.slice(0, found.index);
  // "Leaves at 2, arrives at 6:10": both are known, and not mixed up.
  if (ONCE_THERE.test(before) || AN_HOUR.test(before)) return null;
  const [after] = said.slice(found.index + found[0].length).split(SETS_OFF);
  const [, atHour, exact] = after.match(AN_HOUR) ?? [];
  return atHour ?? exact ?? after.match(BARE_HOUR)?.[1] ?? null;
}

/** The same hour of either half of the day is the same: she may not say. */
function onTheClock(hour: string): string {
  const [, hours, minutes = "0"] = hour.match(/^(\d+)(?::(\d+))?/) ?? [];
  // Noon and midnight have no number.
  return hours ? `${Number(hours) % 12}:${Number(minutes)}` : "0:0";
}

/** "5:15 pm" as the app writes it, or null where the half isn't said. */
function inFull(hour: string): string | null {
  const [, hours, minutes = "00", half] =
    hour.match(/^(\d+)(?::(\d+))?\s?([ap])/i) ?? [];
  return half ? `${hours}:${minutes} ${half.toUpperCase()}M` : null;
}

/** What says that it gets in, taken out: the hour beside it says it too. */
export const withoutGettingIn = (said: string) => said.replace(GETS_IN, " ");

const LANDS = /\b(?:land(?:s|ing)?|touch(?:es|ing)? down)\b/i;
/** Whether what was said is of this one: a shuttle waits for the coach. */
function isOfThis(what: string, said: string): boolean {
  const at = said.search(LANDS);
  // "We land at 3, then a taxi" is of a flight, and "the ferry lands" isn't.
  const first =
    at < 0 ? travelModeIn(said) : (travelModeIn(said.slice(0, at)) ?? "plane");
  return !first || first === travelModeIn(what);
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
  const theirs = isOfThis(what, said) ? saidToGetIn(plainTimes(said)) : null;
  if (starts && !isNamedSo) {
    if (!theirs || onTheClock(theirs) !== onTheClock(starts)) return read;
  }
  if (!starts && GOES_ON.test(said)) return { ...read, what };
  const [inNote, hourInNote] = read.note?.match(IN_NOTE) ?? [];
  const at = starts ?? ends;
  const hour = at ? formatTime(at) : (hourInNote ?? (theirs && inFull(theirs)));
  if (!hour) return { ...read, what };
  const rest = read.note?.slice(inNote?.length ?? 0) ?? "";
  const note = notesOf([`Arrives at ${hour}`, rest]);
  return { ...read, what, startsAt: null, endsAt: null, note };
}
