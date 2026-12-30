/**
 * Finds which day of the trip a typed line means: "Fri dinner 7pm", "tomorrow
 * brunch", "Museum on Jan 2". Only days of the trip count, so a word that
 * names none of them stays in the name.
 */
import type { LooseTime } from "@/features/itinerary/loose-time";
import { addDays, formatWeekday } from "@/lib/dates";

export type Around = {
  /** Every day of the trip, in order. */
  days: string[];
  /** The day in view. "Fri" is the first Friday from there on. */
  near: string;
  /** Null when it is not known. It need not be one of the days. */
  today: string | null;
};

export type DayRead = {
  /** The line without the words that said the day. */
  rest: string;
  day: string | null;
  /** "Fri night" says when as well. */
  part: LooseTime | null;
  /** A day that was named and is not on the trip: "Wednesday". */
  outside: string | null;
};

const WEEK = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const PART = "(?:\\s+(morning|afternoon|evening|night)\\b)?";
/** "Staying at the Marlowe from Saturday" is called "The Marlowe". */
const LEAD =
  "(?:\\b(?:(?:from|starting|beginning)(?:\\s+on)?|on|this|next|for)\\s+)?";
/** Friday, but not Black Friday and not "Sunday's best". */
const WEEKDAY = new RegExp(
  `${LEAD}(?<!\\b(?:black|good|fat|ash|palm|easter|super|cyber)\\s)\\b(sun|mon|tues|wednes|thurs|fri|satur)day\\b(?!['’]s)${PART}`,
  "i",
);
const SHORT = "(sun|mon|tues?|weds?|thu(?:rs?)?|fri|sat)";
/**
 * "Fri" counts where nobody would mean anything else by it: at either end of
 * the line, after "on", or beside a time. "Sit in the sun", "Sun hat" and
 * "Mon Ami Gabi" are not days.
 */
const SHORT_DAYS = [
  new RegExp(`\\b(?:on|this|next)\\s+${SHORT}\\b\\.?${PART}`, "i"),
  new RegExp(
    `^\\s*${SHORT}\\b\\.?(?!\\s*(?:['’&-]|hat|bath|screen|cream|lounger|salutation|valley|peak|ami\\b|ch[ée]ri|dance|deck))${PART}`,
    "i",
  ),
  new RegExp(`(?<=\\d(?:\\s?[ap]m)?[\\s,]+)${SHORT}\\b\\.?${PART}`, "i"),
  new RegExp(
    `(?<!\\b(?:the|in|of|under|some|more)\\s+)\\b${SHORT}\\b\\.?${PART}(?=\\s*(?:$|[,;?]|@|\\bat\\b|\\bfrom\\b|\\d))`,
    "i",
  ),
];
/** "Jan", "Sept." or "January", but not "Marina 5" or "Mark 7". */
const MONTH = `(${MONTHS.map(
  (name) => `${name.slice(0, 3)}(?:${name.slice(3)})?`,
).join("|")}|sept)\\b\\.?`;
const NTH = "(\\d{1,2})(?:st|nd|rd|th)?";
const DATES: [RegExp, (match: RegExpMatchArray) => [number | null, number]][] =
  [
    [
      new RegExp(`${LEAD}\\b${MONTH}\\s+${NTH}\\b(?!:)`, "i"),
      ([, month, date]) => [monthOf(month), Number(date)],
    ],
    [
      new RegExp(`${LEAD}(?:the\\s+)?\\b${NTH}\\s+(?:of\\s+)?${MONTH}\\b`, "i"),
      ([, date, month]) => [monthOf(month), Number(date)],
    ],
    [
      new RegExp(`${LEAD}\\b(\\d{1,2})/(\\d{1,2})(?:/\\d{2}(?:\\d{2})?)?\\b`),
      ([, month, date]) => [Number(month), Number(date)],
    ],
    [
      /\bon the (\d{1,2})(?:st|nd|rd|th)\b/i,
      ([, date]) => [null, Number(date)],
    ],
  ];
const RELATIVE =
  /\b(?:(today)|(tonight)|(tomorrow|tomorow|tmrw|tmr))\b(?:\s+(morning|afternoon|evening|night)\b)?/i;

const monthOf = (name: string) =>
  MONTHS.findIndex((one) =>
    one.toLowerCase().startsWith(name.slice(0, 3).toLowerCase()),
  ) + 1;

const partOf = (word: string | undefined): LooseTime | null =>
  word
    ? word.toLowerCase() === "night"
      ? "evening"
      : (word.toLowerCase() as LooseTime)
    : null;

const without = (text: string, match: RegExpMatchArray) =>
  text
    .replace(match[0], " ")
    .replace(/\s+/g, " ")
    .replace(/^[\s,;:]+|[\s,;]+$/g, "")
    .trim();

function byDate(text: string, { days }: Around): DayRead | null {
  let outside: string | null = null;
  for (const [pattern, read] of DATES) {
    const match = text.match(pattern);
    if (!match) continue;
    const [month, date] = read(match);
    const day = days.find(
      (one) =>
        Number(one.slice(8)) === date &&
        (month === null || Number(one.slice(5, 7)) === month),
    );
    if (day) {
      return { rest: without(text, match), day, part: null, outside: null };
    }
    // "Jul 4" is a date wherever it stands. "1/2" may be half of something.
    if (month && date >= 1 && date <= 31 && /[a-z]{3}/i.test(match[0])) {
      outside ??= `${MONTHS[month - 1].slice(0, 3)} ${date}`;
    }
  }
  return outside ? { rest: text, day: null, part: null, outside } : null;
}

function byName(text: string, { days, near }: Around): DayRead | null {
  for (const pattern of [WEEKDAY, ...SHORT_DAYS]) {
    const match = text.match(pattern);
    if (!match) continue;
    const start = match[1].slice(0, 3).toLowerCase();
    const name = WEEK.find((one) => one.toLowerCase().startsWith(start));
    const named = days.filter((one) => formatWeekday(one) === name);
    const day = named.find((one) => one >= near) ?? named.at(-1);
    if (!day) {
      return { rest: text, day: null, part: null, outside: name ?? null };
    }
    const rest = without(text, match);
    return { rest, day, part: partOf(match[2]), outside: null };
  }
  return null;
}

function byToday(text: string, { days, today }: Around): DayRead | null {
  const match = text.match(RELATIVE);
  if (!match || !today) return null;
  const day = match[3] ? addDays(today, 1) : today;
  if (!days.includes(day)) {
    const outside = match[3] ? "Tomorrow" : match[2] ? "Tonight" : "Today";
    return { rest: text, day: null, part: null, outside };
  }
  return {
    rest: without(text, match),
    day,
    part: match[2] ? "evening" : partOf(match[4]),
    outside: null,
  };
}

/** The day a line names, and the line without it. */
export function readDay(text: string, around: Around): DayRead {
  const reads = [byDate, byToday, byName].map((read) => read(text, around));
  // "Jul 4 party Sat" is on Saturday, whatever the fourth of July is.
  const found = reads.find((read) => read?.day) ?? reads.find(Boolean);
  // Nothing but a day is not a plan yet, and its words are all there is.
  if (!found) return { rest: text, day: null, part: null, outside: null };
  if (!found.day) return found;
  // "Fri, Jan 1" says the same day twice.
  const again = byName(found.rest, { ...around, near: found.day });
  return again?.day === found.day
    ? { ...found, rest: again.rest, part: found.part ?? again.part }
    : found;
}

const ANY_NAME =
  "(?:sun|mon|tues?|wed(?:nes|s)?|thu(?:rs?)?|fri|sat(?:ur)?)(?:day)?\\b\\.?";
const ANY_DATE = `(?:${MONTH.replace("(", "(?:")}\\s+\\d{1,2}(?:st|nd|rd|th)?|\\d{1,2}/\\d{1,2})`;
const ANY_DAY = `(?:${ANY_NAME}[\\s,]+${ANY_DATE}|${ANY_NAME}|${ANY_DATE})`;
/** "Fri to Sun", "Jan 15-17", "from Tuesday until Thursday". */
const FROM_TO = new RegExp(
  `(?:\\bfrom\\s+)?\\b(${ANY_DAY})\\s*(?:-|–|—|\\bto\\b|\\buntil\\b|\\btill?\\b|\\bthrough\\b|\\bthru\\b)\\s*(${ANY_DAY}|\\d{1,2}(?:st|nd|rd|th)?)(?![\\w:/]|\\s*[ap]\\.?m\\b)`,
  "i",
);
/** Longer than this is a slip, and no stay. */
const LONGEST = 60;

/**
 * Check-in and check-out in one line: "Fri to Sun" is two nights. `rest` still
 * has the first of the two days in it, for `readDay`.
 */
export function readFromTo(
  text: string,
  around: Around,
): { rest: string; nights: number } | null {
  const match = text.match(FROM_TO);
  const from = match && readDay(match[1], around).day;
  if (!match || !from) return null;
  // The end may be after the last day of the trip, so it is counted off.
  const after = Array.from({ length: LONGEST }, (_, index) =>
    addDays(from, index + 1),
  );
  const isEnd = /^\d+(?:st|nd|rd|th)?$/i.test(match[2])
    ? (day: string) =>
        day.slice(0, 7) === from.slice(0, 7) &&
        Number(day.slice(8)) === Number.parseInt(match[2], 10)
    : null;
  const end = isEnd
    ? after.find(isEnd)
    : readDay(match[2], { days: after, near: after[0], today: null }).day;
  if (!end) return null;
  return {
    rest: text.replace(match[0], match[1]),
    nights: after.indexOf(end) + 1,
  };
}
