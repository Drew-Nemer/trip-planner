/**
 * How long a typed line says something takes, how many nights it is, and when
 * it says it gets in.
 */
import { DAY_MINUTES } from "@/features/itinerary/slots";

const clean = (text: string) =>
  text
    .replace(/\s+/g, " ")
    .replace(/ (?=[,;])/g, "")
    .replace(/^[\s,;]+|[\s,;]+$/g, "")
    .trim();

const HOURS = "(?:hours?|hrs?|h)";
const MINUTES = "(?:minutes?|mins?)";
const AMOUNT = "(\\d{1,2}(?:\\.\\d{1,2})?)";
/** "In 2 hours" and "2 hours before" are about when, not how long. */
const NOT_BEFORE = "(?<!\\b(?:in|within|every|after|before|last|first)\\s+)";
const NOT_AFTER =
  "(?!\\s+(?:early|earlier|later?|before|after|ahead|away|from|notice)\\b)";
const LONG: [RegExp, (match: RegExpMatchArray) => number][] = [
  [
    `${AMOUNT}[\\s-]?${HOURS}(?:\\s*(?:and\\s+)?(\\d{1,2})\\s?(?:${MINUTES}|m))?`,
    ([, hours, minutes]: RegExpMatchArray) =>
      Number(hours) * 60 + Number(minutes ?? 0),
  ] as const,
  [
    `${AMOUNT.replace("{1,2}", "{1,3}")}[\\s-]?${MINUTES}`,
    ([, minutes]: RegExpMatchArray) => Number(minutes),
  ] as const,
  ["half an hour", () => 30] as const,
  ["an hour and a half", () => 90] as const,
  ["an hour", () => 60] as const,
].map(([words, minutes]) => [
  new RegExp(
    `[\\s,(]*${NOT_BEFORE}\\b(?:for\\s+)?${words}\\b\\)?${NOT_AFTER}`,
    "i",
  ),
  minutes,
]);
const SHORTEST = 5;
const LONGEST = 16 * 60;

/** Lifts "3 hours", "90 min" or "for an hour" out of a line. */
export function readLength(
  text: string,
): { title: string; minutes: number } | null {
  for (const [pattern, read] of LONG) {
    const match = text.match(pattern);
    if (!match) continue;
    const minutes = Math.round(read(match));
    const title = clean(text.replace(match[0], " "));
    if (!title || minutes < SHORTEST || minutes > LONGEST) return null;
    return { title, minutes };
  }
  return null;
}

const COUNTS = "one|two|three|four|five|six|seven|eight|nine|ten".split("|");
/** "3 nights", "3-night", "3 night stay" and "1 night", not "66 night drive". */
const NIGHTS = new RegExp(
  `[\\s,(]*${NOT_BEFORE}\\b(?:for\\s+)?(?:(\\d{1,2}|${COUNTS.join("|")})(?:\\s?nights|-nights?|\\s?night(?=\\s+stay))|(1|one)\\s?night)\\b(?:\\s+stay\\b)?\\)?${NOT_AFTER}`,
  "i",
);

/**
 * Lifts "3 nights" out of a line. At its beginning, as in "3 nights at the
 * inn", it is part of the name and stays there.
 */
export function readNights(
  text: string,
): { title: string; nights: number } | null {
  const match = text.match(NIGHTS);
  if (!match) return null;
  const said = match[1] ?? match[2];
  const nights = COUNTS.indexOf(said.toLowerCase()) + 1 || Number(said);
  if (nights < 1) return null;
  const title = match.index === 0 ? "" : clean(text.replace(match[0], " "));
  return { title: title || text, nights };
}

const ARRIVES =
  /[\s,(]*\b(?:arriv(?:es?|ing)|gets? in|lands?|landing|ends?|ending)\s+(?:at\s+|by\s+|around\s+)?(\d{1,2})(?::([0-5]\d))?(?:\s*([ap])\.?m\.?(?![a-z]))?\)?(?=\s*(?:$|[,;)]))/i;

/**
 * Lifts "arrives 6" out of a line. `after` gives the first such time after
 * the one it leaves, in minutes from midnight of the day it leaves.
 */
export function readArrival(
  text: string,
): { title: string; after: (start: number) => number } | null {
  const match = text.match(ARRIVES);
  const title = match && clean(text.replace(match[0], " "));
  if (!match || !title) return null;
  const [, typed, minute, meridiem] = match;
  const hour = Number(typed);
  if (hour > 23 || (meridiem && (hour < 1 || hour > 12))) return null;
  const morning = (hour % 12) * 60 + Number(minute ?? 0);
  const written = hour * 60 + Number(minute ?? 0);
  const times = meridiem
    ? [meridiem.toLowerCase() === "p" ? morning + DAY_MINUTES / 2 : morning]
    : hour === 0 || hour > 12 || typed.startsWith("0")
      ? [written]
      : [morning, morning + DAY_MINUTES / 2];
  return {
    title,
    after: (start) =>
      Math.min(
        ...times.map((time) => (time > start ? time : time + DAY_MINUTES)),
      ),
  };
}
