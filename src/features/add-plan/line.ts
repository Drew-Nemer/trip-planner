import {
  type ByAMeal,
  LOOSE_TIMES,
  type LooseTime,
  readByAMeal,
  readLooseTime,
  readPhrase,
} from "@/features/itinerary/loose-time";
import {
  endsWithAnHour,
  guessActivityCategory,
  parseQuickActivity,
  type QuickActivity,
} from "@/features/itinerary/quick-add";
import { DAY_MINUTES, toClock, toMinutes } from "@/features/itinerary/slots";
import { readPlace } from "@/features/places/known";
import type { Activity, ActivityCategory } from "@/lib/database.types";
import { readAddress } from "./address-in-line";
import { type Around, readDay, readFromTo } from "./day-in-line";
import { readArrival, readLength, readNights } from "./length-in-line";

export type ReadLine = QuickActivity & {
  /** The day the words name, if they do. */
  day: string | null;
  /** A day they name that is not on the trip. */
  outside: string | null;
  /** The part of the day, for a line with no clock time. */
  part: LooseTime | null;
  /** It is only the kind of meal that says so: "Lunch at the deli". */
  byName: boolean;
  /** "after lunch", for a line with no clock time. */
  meal: ByAMeal | null;
  /** "3 hours" in a line with no clock time, and its name without it. */
  long: { minutes: number; title: string } | null;
  /** "3 nights", and the name without it. */
  nights: { nights: number; title: string } | null;
  /** Where they are staying, or home, for a line that names no other place. */
  goes_to: Activity["goes_to"];
  /** "294 Mountain Rd, Stowe", which is not part of its name. */
  address: string | null;
};
type WithoutAddress = Omit<ReadLine, "address">;

const lift = (title: string) => title[0].toUpperCase() + title.slice(1);

const AT_THE_STAY = /\s+(?:at|in|to)\s+(?:the|our|my)\s.*$/i;
const SLEEPING = /^(?:stay|sleep|night|room|book|\d+ nights?)/i;
/** What goes on for some nights and is no bed. */
const EVENTS = /\b(?:festival|shows?|concerts?|party|music|jazz|market)\b/i;

/**
 * What a line about their own hotel or home is. "Back to the hotel" is the
 * way there and "Nap at the hotel" is a nap. Neither is another stay.
 */
function atTheirs({
  title,
  category,
}: QuickActivity): Pick<ReadLine, "category" | "goes_to"> {
  const place = readPlace(title);
  if (!place) return { category, goes_to: null };
  const is = (now: ActivityCategory) => ({
    category: now,
    goes_to: now === "lodging" ? null : place.goes_to,
  });
  if (place.back) return is("travel");
  if (category !== "lodging" || SLEEPING.test(title)) return is(category);
  const doing = parseQuickActivity(title.replace(AT_THE_STAY, ""));
  return is(doing?.category ?? category);
}

/** "The Marlowe, 3 nights" is a stay, though its name does not say so. */
function forNights(line: Omit<WithoutAddress, "nights">): WithoutAddress {
  const nights = readNights(line.title);
  const isStay =
    nights !== null &&
    // "Sledding one night" is only when.
    nights.nights > 1 &&
    nights.title !== line.title &&
    line.category === "activity" &&
    line.goes_to === null &&
    !EVENTS.test(nights.title);
  return { ...line, category: isStay ? "lodging" : line.category, nights };
}

/**
 * A line with a clock time, and how long it is if it says: "Hike 3 hours
 * 8am" ends at 11, and "Train 2pm arrives 6" at 6.
 */
function readTimed(text: string, said?: string): QuickActivity | null {
  const [arrival, long] = [readArrival(text), readLength(text)];
  for (const [found, end] of [
    [arrival, (from: number) => arrival?.after(from)],
    [long, (from: number) => from + (long?.minutes ?? 0)],
  ] as const) {
    const read = found && parseQuickActivity(found.title, said);
    if (!read?.start_time || read.end_time) continue;
    const until = end(toMinutes(read.start_time));
    if (until === undefined) continue;
    return { ...read, end_time: toClock(until % DAY_MINUTES) };
  }
  return parseQuickActivity(text, said);
}

/**
 * Reads one typed line as a plan: its name, its kind, its day and when it is.
 * "Fri dinner 7pm" is dinner on Friday at 19:00, "Museum Sat afternoon" is a
 * museum with no set hour, and "Skating after lunch" stands beside the lunch.
 */
export function readLine(
  text: string,
  around: Around,
  /** She said that it is somewhere to stay. */
  isStay = false,
): ReadLine | null {
  const found = readAddress(text);
  // "Fri 294 Mountain Rd" has no other name than its address.
  const hasName =
    found !== null && parseQuickActivity(readDay(found.rest, around).rest);
  const words = hasName ? found.rest : text;
  // "Jazz festival Friday to Sunday" starts on Friday.
  const first = readFromTo(words, around)?.rest ?? words;
  const read = readStay(words, around, isStay) ?? readWords(first, around);
  const address = found?.address ?? null;
  return read && { ...read, address, goes_to: address ? null : read.goes_to };
}

/** Goes on for days as well, and nobody sleeps in it. */
const GOES_ON =
  /\b(?:festival|fest|fair|market|camp|conference|summit|tournament|cup|classic|championships?|games|tour|trip|week|weekend|days|sale|show|exhibition|exhibit)\b/i;

/** "Lantern House", all in capitals but for its small words. */
const isPlaceName = (title: string) =>
  /^\p{Lu}\S*(?:\s+(?:(?:of|the|at|on|and|&|by|in|de|la|le)|\p{Lu}\S*))+$/u.test(
    title,
  ) && !GOES_ON.test(title);

/** "Hotel Topnotch Fri to Sun": the day they check in, and how many nights. */
function readStay(
  text: string,
  around: Around,
  isStay: boolean,
): WithoutAddress | null {
  const found = readFromTo(text, around);
  const read = found && readWords(found.rest, around);
  if (!read) return null;
  // "Lantern House Friday to Sunday": what has a name and nights is slept in.
  const isInn = read.category === "activity" && isPlaceName(read.title);
  if (!isStay && !isInn && read.category !== "lodging") return null;
  const nights = { nights: found.nights, title: read.title };
  return { ...read, ...(isInn && { category: "lodging" }), nights };
}

function readWords(text: string, around: Around): WithoutAddress | null {
  const { rest, day, part: dayPart, outside } = readDay(text, around);
  // "Hike at 6 in the morning": the words say which 6 it is.
  const phrase = readPhrase(rest);
  const said = phrase.part ?? dayPart;
  const timed = readTimed(
    // A number the day was read from is not left in the title.
    endsWithAnHour(text, day !== null)
      ? phrase.title.replace(/\s(\d+)$/, " at $1")
      : phrase.title,
    LOOSE_TIMES.find(({ key }) => key === said)?.key,
  );
  const none = { day, outside, part: null, byName: false, meal: null };
  if (timed?.start_time) {
    return forNights({ ...timed, ...none, long: null, ...atTheirs(timed) });
  }
  // Without an hour, "Fri" or "in the morning" alone is still a name.
  const plain = parseQuickActivity(phrase.title) ?? parseQuickActivity(text);
  if (!plain) return null;
  const meal = readByAMeal(plain.title);
  const title = meal ? lift(meal.title) : plain.title;
  const found = readLength(title);
  const long = found && { ...found, title: lift(found.title) };
  // A hot tub after dinner is no dinner.
  const category = meal ? guessActivityCategory(title) : plain.category;
  const line = {
    ...plain,
    ...none,
    title,
    long,
    ...atTheirs({ ...plain, category, title }),
  };
  if (meal) return forNights({ ...line, meal });
  const part = said ?? readLooseTime(title).part;
  return forNights({ ...line, part, byName: said === null && part !== null });
}
