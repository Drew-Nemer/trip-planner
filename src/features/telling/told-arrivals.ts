/**
 * "Friday we land at 1:05 and take the taxi at 1:30" tells of two things. An
 * AI at times takes the first for news, "we're here", or leaves it out, and
 * the landing is in none of the plans. Here it becomes one again.
 */
import { readDay } from "@/features/add-plan/day-in-line";
import { notesOf } from "@/features/add-plan/shorten";
import { plansCalled, wordsOf } from "./called";
import type { Facts } from "./facts";
import {
  arrivalIn,
  arrivesAt,
  clockOf,
  givenOf,
  hoursOf,
  isJourney,
  isOfThis,
  LANDS,
  midnightIn,
  onTheClock,
} from "./gets-in";
import { partsOf } from "./left-out";
import { plainTimes } from "./spoken";
import { around, isTheirRide, rideBefore } from "./whose-ride";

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

/** "We get to Dorset", "we'll be there": as news, they arrive there. */
const GETS_THERE: [RegExp, string][] = [
  [/\bget(?:ting)? to\b/i, "arrive at"],
  [/\bget(?:ting)? there\b/i, "arrive"],
  [/(?:\bwill|'ll) be (?:there|here|at)\b/i, " arrive"],
];

const inWords = (text: string) => text.toLowerCase().replace(/[’‘]/g, "'");

/** Their own word for the ride. Only a flight is told without one. */
function rideIn(said: string): string | null {
  const [ride] = said.match(RIDE) ?? [];
  if (!ride) return LANDS.test(said) ? "Flight" : null;
  // The app knows a flight for a journey, and "plane" could be a museum's.
  if (/plane/i.test(ride)) return "Flight";
  return ride[0].toUpperCase() + ride.slice(1).toLowerCase();
}

/** Whether it is only the place that they get to: "we land in Dorset". */
function isWhere(what: string, { verb }: { verb: string }, said: string) {
  const words = inWords(said);
  const behind = words
    .slice(words.indexOf(inWords(verb)) + verb.length)
    .replace(/^\s+(?:(?:in|at|to|into)\s+)?(?:the\s+)?/, "");
  const place = inWords(what).replace(/^the\s+/, "");
  return (
    place !== "" &&
    behind.startsWith(place) &&
    !/^\w/.test(behind.slice(place.length))
  );
}

const isWithin = (some: string, all: string) =>
  inWords(all).includes(inWords(some));

type Arrival = NonNullable<ReturnType<typeof arrivalIn>>;
/** What stands around one of the answers. */
type Beside<R> = {
  text: string;
  facts: Facts;
  earlier: R[];
  next?: { said: string; may: R[] };
};

/** The day that is named for it in its own sentence. */
function dayOf(
  said: string,
  { text, facts, next }: Omit<Beside<Read>, "earlier">,
): string | null {
  const { sentence, earlier } = around(said, text);
  const parts = [...partsOf(earlier), said].reverse();
  const own = parts.flatMap((part) => readDay(part, facts.around).day ?? []);
  const [after] = next && isWithin(next.said, sentence) ? next.may : [];
  return own[0] ?? after?.day ?? null;
}

/** What an AI named after the arrival, or after the place, as the ride it is. */
function asJourney<R extends Read>(
  read: R,
  said: string,
  told: Arrival,
  /** "Coach", and what a coach that was told before it is called. */
  { ride, same }: { ride: string | null; same?: string },
  /** "13:05", when it gets in. */
  at: string | null,
): R {
  const { what, note } = read;
  const plan = { ...read, do: "plan" };
  const isNameless = what === "" || ONLY_ARRIVES.test(what);
  const isPlace = !isNameless && !isJourney(what) && isWhere(what, told, said);
  const isKnown =
    !at || read.startsAt || read.endsAt || /\d|\bnoon\b/i.test(note ?? "");
  if (isPlace && !ride) {
    // "We get to Pine Lodge at 4": from then on they are there.
    return isKnown ? plan : { ...plan, startsAt: at };
  }
  const name = isPlace
    ? (same ?? `${ride} to ${what}`)
    : isNameless
      ? (ride ?? (what || "Arrive"))
      : what.replace(/^plane\b/i, "Flight");
  if (isKnown || !isJourney(name)) return { ...plan, what: name };
  return { ...plan, what: name, note: notesOf([arrivesAt(at), note ?? ""]) };
}

/**
 * What an AI took for news, or for a place, as the journey that was told. Of
 * "she lands at 3" as news nothing can be made: then their words are shown.
 */
function asRide<R extends Read>(
  one: R,
  said: string,
  beside: Beside<R>,
): R | null {
  const { text, facts, earlier, next } = beside;
  if (!/^(?:plan|arrived)$/.test(one.do)) return one;
  const what = one.what.trim().replace(NO_PLACE, "");
  const read = { ...one, what };
  const isNews = read.do === "arrived";
  const words = isNews
    ? GETS_THERE.reduce((all, [from, to]) => all.replace(from, to), said)
    : said;
  const told = arrivalIn(plainTimes(words));
  if (!told) return read;
  const { day } = readDay(said, facts.around);
  const isToCome =
    told.hour !== null || (day !== null && day !== facts.now.today);
  // "We're landing now" is news, and so is being at what is planned already.
  if (isNews && !isToCome) return read;
  if (isNews && what && plansCalled(what, facts.plans, facts.around).length) {
    return read;
  }
  if (!isTheirRide(told, said, text)) return isNews ? null : read;
  const own = rideIn(what) ?? rideIn(said);
  const ride = own ?? rideIn(rideBefore(told, said, text));
  // "The coach leaves at 9 and gets to Dorset at noon" is one coach.
  const same = own ? undefined : earlier.findLast((it) => isJourney(it.what));
  const name = { ride, same: same?.what };
  const { hours } = hoursOf(told, behind(said, text));
  const given = givenOf(hours, read);
  const plan = { ...read, day: read.day ?? dayOf(said, beside) };
  if (hours.length > 1 && !given) {
    return isNews ? null : asJourney(plan, words, told, name, null);
  }
  const isAsWritten =
    given !== null && (given === read.startsAt || given === read.endsAt);
  const at = isAsWritten
    ? given
    : told.hour && clockOf(given ?? told.hour, next?.may[0]?.startsAt);
  // The hour that it gets in, handed over as the one that it leaves.
  const isTurned = given !== null && given === read.startsAt && !read.endsAt;
  const turned = isTurned ? { ...plan, startsAt: null } : plan;
  return asJourney(turned, words, told, name, at);
}

/**
 * Whether they told of getting in at one hour or another, and not which: then
 * no reading without an AI may pick one of them either.
 */
export const isHourOpen = (text: string) =>
  partsOf(text).some((part) => {
    const told = arrivalIn(plainTimes(part));
    return (
      told !== null &&
      isTheirRide(told, part, text) &&
      hoursOf(told, behind(part, text)).hours.length > 1
    );
  });

/** Whether one of the answers is this ride, at whatever end of it. */
function isTold<R extends Read>(
  { said, may, isQuestion }: Told<R>,
  part: string,
  hours: string[],
): boolean {
  const isInIt = isWithin(part, said);
  if (isQuestion) return isInIt;
  const isOfIt = isInIt || isWithin(said, part);
  return may.some(
    (read) =>
      isJourney(read.what) &&
      isOfThis(read.what, part) &&
      (isOfIt || givenOf(hours, read) !== null),
  );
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

/** What was said from these words on, to the end of the sentence. */
function behind(said: string, text: string): string {
  const { sentence, earlier } = around(said, text);
  return plainTimes(sentence.slice(earlier.length));
}

/** All that was told, with each arrival in it as the journey that it ends. */
export function withArrivals<R extends Read>(
  items: Told<R>[],
  text: string,
  facts: Facts,
  /** A plan of which nothing is known yet. */
  blank: R,
): Told<R>[] {
  const named = items.map((item, at) => ({
    ...item,
    may: item.may.flatMap((read) => {
      const earlier = items.slice(0, at).flatMap(({ may }) => may);
      const next = items[at + 1];
      return asRide(read, item.said, { text, facts, earlier, next }) ?? [];
    }),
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
    const { hours, words: own } = hoursOf(arrival, behind(part, text));
    if (
      !ride ||
      !isTheirRide(arrival, part, text) ||
      told.some((one) => isTold(one, part, hours))
    ) {
      return told;
    }
    const at = inWords(text).indexOf(inWords(part));
    const after = told.findIndex(({ said }) => {
      const from = inWords(text).indexOf(inWords(said));
      return from >= 0 && from + said.length > at;
    });
    const place = after < 0 ? told.length : after;
    const next = told[place];
    const [then] = next?.may ?? [];
    const gets =
      clockOf(arrival.hour, then?.startsAt) ?? midnightIn(arrival.hour);
    if (hours.length > 1) {
      // One hour or the other: she sees her words, and says which.
      const isShown = told.some(
        ({ said, may }) =>
          may.length === 0 && (isWithin(said, own) || isWithin(own, said)),
      );
      const open: Told<R> = { said: own, isQuestion: false, may: [] };
      return isShown
        ? told
        : [...told.slice(0, place), open, ...told.slice(place)];
    }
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
          day: dayOf(part, { text, facts, next }) ?? then?.day ?? null,
          note: gets && arrivesAt(gets),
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
