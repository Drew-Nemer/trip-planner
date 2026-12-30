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
const GETS_IN =
  /\b(?:arriv(?:es?|ing|al)|gets? in|getting in|gets (?:there|to)|lands?|landing)\b/i;
const SETS_OFF = /\b(?:leav(?:es?|ing)|depart\w*|sets? off|sets? out)\b/i;
/** "After we arrive at 3", "on arrival", "arrives at the stop at 9". */
const NOT_THE_JOURNEY = [
  /\b(?:after|once|when|until|before)\b(?:(?!\b(?:leav|depart|sets? o)).)*\barriv/i,
  /\b(?:on|upon|from|for)\s+(?:(?:the|our|my|your|their)\s+)?arrival/i,
  /\b(?:arriv\w*\s+(?:at|to)|gets to)\s+(?:(?:the|our|my)\s+)?(?:\w+\s+)?(?:station|stop|terminal|airport|gate|dock|pier)\b/i,
];
/** "Drive around until 4" ends then, and gets nowhere. */
const GOES_ON = /\b(?:until|till?)\b/i;

/** "Coach arrival", "Coach to arrivals": the coach, by another name. */
const ARRIVAL_IN_NAME =
  /(?<!\b(?:on|upon|after|before|from|for|at|the|our))\s+(?:to\s+)?arrivals?$/i;
/** "Arrives Saturday at 6:10 PM", at the start of a note. */
const IN_NOTE = new RegExp(
  `^arriv(?:es?|ing|al)(?:\\s+(?:on\\s+)?\\w+day)?\\s+(?:${AT})?(${HOUR})(?![\\d:])[.,;]?\\s*`,
  "i",
);

const onTheClock = (at: string) => {
  const [hours, minutes] = at.split(":").map(Number);
  return `${hours % 12}:${minutes}`;
};
const isClock = (at: string | null) =>
  at !== null && /^([01]\d|2[0-3]):[0-5]\d$/.test(at);

/** Asked the way a new plan is, so that a "coach" is one too. */
const isJourney = (what: string) =>
  shorten(what, guessActivityCategory(what), null).category === "travel";

/** The hour that was said for getting in, whatever half of the day. */
function saidToGetIn(said: string): string | null {
  if (NOT_THE_JOURNEY.some((other) => other.test(said))) return null;
  const found = said.match(GETS_IN);
  if (found?.index === undefined) return null;
  // "Leaves at 2, arrives at 6:10": both are known, and not mixed up.
  if (AN_HOUR.test(said.slice(0, found.index))) return null;
  const [after] = said.slice(found.index + found[0].length).split(SETS_OFF);
  const [, atHour, exact] = after.match(AN_HOUR) ?? [];
  const hour = atHour ?? exact ?? after.match(BARE_HOUR)?.[1];
  if (!hour) return null;
  const [, hours, minutes = "0"] = hour.match(/^(\d+)(?::(\d+))?/) ?? [];
  // Noon and midnight.
  if (!hours) return "0:0";
  return `${Number(hours) % 12}:${Number(minutes)}`;
}

/** Whether what was said is of this one: a shuttle waits for the coach. */
function isOfThis(what: string, said: string): boolean {
  const first = travelModeIn(said);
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
  if (starts && !isNamedSo) {
    const isIt = saidToGetIn(plainTimes(said)) === onTheClock(starts);
    if (!isIt || !isOfThis(what, said)) return read;
  }
  if (!starts && GOES_ON.test(said)) return { ...read, what };
  const [inNote, hourInNote] = read.note?.match(IN_NOTE) ?? [];
  const at = starts ?? ends;
  const hour = at ? formatTime(at) : hourInNote;
  if (!hour) return { ...read, what };
  const rest = read.note?.slice(inNote?.length ?? 0) ?? "";
  const note = notesOf([`Arrives at ${hour}`, rest]);
  return { ...read, what, startsAt: null, endsAt: null, note };
}
