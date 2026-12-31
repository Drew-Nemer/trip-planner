/**
 * "Friday we land at 1:05 and take the taxi at 1:30" tells of two things. An
 * AI at times takes the first for news, "we're here", or leaves it out, and
 * the landing is in none of the plans. Here it becomes one again.
 */
import { readDay } from "@/features/add-plan/day-in-line";
import { formatTime } from "@/lib/dates";
import { plansCalled, wordsOf } from "./called";
import type { Facts } from "./facts";
import {
  arrivalIn,
  inFull,
  isJourney,
  isOfThis,
  LANDS,
  onTheClock,
} from "./gets-in";
import { partsOf } from "./left-out";
import { plainTimes } from "./spoken";
import { isTheirRide, rideBefore } from "./whose-ride";

type Read = {
  do: string;
  what: string;
  day: string | null;
  startsAt: string | null;
  endsAt: string | null;
  note: string | null;
};
type Told<R> = { said: string; may: R[]; isQuestion: boolean };

const RIDE =
  /\b(?:coach|bus|train|shuttle|ferry|boat|flight|plane|tram|taxi|cab)\b/i;
/** "Land", "Plane touches down": the ride, by the one thing said of it. */
const ONLY_ARRIVES =
  /^(?:\w+\s+)?(?:arriv(?:e|es|al|ing)|land(?:s|ing)?|touch(?:es|ing)? down|(?:gets|pulls|rolls) in)(?:\s+(?:at|in)\s+(?:the\s+)?airport)?$/i;
/** "Coach to", where nobody said where to. */
const NO_PLACE = /(?<=\w)\s+(?:to|from)$/i;
/** What takes an hour back: then it is no use to look for the first one. */
const TAKES_BACK = /\b(?:no|nope|wait|sorry|oops|actually|i mean|scratch)\b/i;

const inWords = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'");

/** Their own word for the ride. Only a flight is told without one. */
function rideIn(said: string): string | null {
  const [ride] = said.match(RIDE) ?? [];
  if (!ride) return LANDS.test(said) ? "Flight" : null;
  // The app knows a flight for a journey, and "plane" could be a museum's.
  if (/plane/i.test(ride)) return "Flight";
  return ride[0].toUpperCase() + ride.slice(1).toLowerCase();
}

/**
 * What an AI took for news, or named after its arrival, as the ride it is. Of
 * "she lands at 3" as news nothing can be made: then their words are shown.
 */
function asRide<R extends Read>(
  one: R,
  said: string,
  text: string,
  facts: Facts,
): R | null {
  if (!/^(?:plan|arrived)$/.test(one.do)) return one;
  const what = one.what.trim().replace(NO_PLACE, "");
  const read = { ...one, what };
  const told = arrivalIn(plainTimes(said));
  if (!told) return read;
  const isNews = read.do === "arrived";
  const day = read.day ?? readDay(said, facts.around).day;
  const isToCome =
    told.hour !== null || (day !== null && day !== facts.now.today);
  // "We're landing now" is news, and so is being at what is planned already.
  if (isNews && !isToCome) return read;
  if (isNews && what && plansCalled(what, facts.plans, facts.around).length) {
    return read;
  }
  if (!isTheirRide(told, said, text)) return isNews ? null : read;
  const isNameless = what === "" || ONLY_ARRIVES.test(what);
  const named = () => rideIn(rideBefore(told, said, text));
  const name = isNameless
    ? (rideIn(what) ?? rideIn(said) ?? named() ?? (what || "Arrive"))
    : what.replace(/^plane\b/i, "Flight");
  return { ...read, do: "plan", what: name };
}

/** Whether one of the answers is this ride, at whatever end of it. */
function isTold<R extends Read>(
  { said, may, isQuestion }: Told<R>,
  part: string,
  hour: string,
): boolean {
  const isInIt = inWords(said).includes(inWords(part));
  if (isQuestion) return isInIt;
  return may.some(({ what, startsAt, endsAt, note }) => {
    if (!isJourney(what) || !isOfThis(what, part)) return false;
    const hours = [startsAt, endsAt, ...(note?.match(/\d{1,2}:\d\d/g) ?? [])];
    return isInIt || hours.some((at) => at && onTheClock(at) === hour);
  });
}

/** 1:05 told before a taxi at 13:30 is 13:05. */
function justBefore(hour: string, next: string | null): string | null {
  const [hours, minutes] = onTheClock(hour).split(":").map(Number);
  const at = (half: number) =>
    `${String(hours + half).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
  return next ? ([at(12), at(0)].find((one) => one <= next) ?? null) : null;
}

/** "Take the taxi at 1:30", where the landing told before it stood in it. */
const without = (said: string, part: string) => {
  const at = inWords(said).indexOf(inWords(part));
  if (at < 0) return said;
  const rest = `${said.slice(0, at)}${said.slice(at + part.length)}`;
  return rest.replace(/^[\s,.;]*(?:(?:and|then|but|plus)\s+)*/i, "").trim();
};

/** The landing in the note of the taxi that waits for it. */
const withoutItsNote = (note: string | null, hour: string) => {
  const kept = note
    ?.split(/(?<=[.;])\s+/)
    .filter((one) => {
      const at = arrivalIn(one.replace(/^land\b/i, "lands"))?.hour;
      return !at || onTheClock(at) !== hour;
    })
    .join(" ");
  return kept || null;
};

/** All that was told, with each arrival in it as the journey that it ends. */
export function withArrivals<R extends Read>(
  items: Told<R>[],
  text: string,
  facts: Facts,
  /** A plan of which nothing is known yet. */
  blank: R,
): Told<R>[] {
  const named = items.map((item) => ({
    ...item,
    may: item.may.flatMap((read) => asRide(read, item.said, text, facts) ?? []),
  }));
  // Of a plan that they picked, all that is told is a change of it.
  if (facts.about || TAKES_BACK.test(text)) return named;
  return partsOf(text).reduce((told, part) => {
    const arrival = arrivalIn(plainTimes(part));
    if (!arrival?.hour) return told;
    const ride =
      rideIn(arrival.before) ??
      (LANDS.test(part) ? "Flight" : rideIn(rideBefore(arrival, part, text)));
    const hour = onTheClock(arrival.hour);
    if (
      !ride ||
      !isTheirRide(arrival, part, text) ||
      told.some((one) => isTold(one, part, hour))
    ) {
      return told;
    }
    const at = inWords(text).indexOf(inWords(part));
    const behind = told.findIndex(({ said }) => {
      const from = inWords(text).indexOf(inWords(said));
      return from >= 0 && from + said.length > at;
    });
    const place = behind < 0 ? told.length : behind;
    const next = told[place];
    const [after] = next?.may ?? [];
    const before = justBefore(arrival.hour, after?.startsAt ?? null);
    const full = inFull(arrival.hour) ?? (before && formatTime(before));
    const words = new Set(wordsOf(part));
    // Its own words, and nothing in the answer that was said in them.
    const isEmpty =
      next !== undefined &&
      inWords(part).includes(inWords(next.said)) &&
      !next.may.some(({ what }) => wordsOf(what).some((one) => words.has(one)));
    const added: Told<R> = {
      said: part,
      isQuestion: false,
      may: [
        {
          ...blank,
          what: ride,
          day: readDay(part, facts.around).day ?? after?.day ?? null,
          note: full && `Arrives at ${full}`,
        },
      ],
    };
    const others = told.slice(place + (isEmpty ? 1 : 0)).map((one) => ({
      ...one,
      said: without(one.said, part),
      may: one.may.map((read) =>
        isOfThis(read.what, part) && isJourney(read.what)
          ? read
          : { ...read, note: withoutItsNote(read.note, hour) },
      ),
    }));
    return [...told.slice(0, place), added, ...others];
  }, named);
}
