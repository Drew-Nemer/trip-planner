// The dates and times in a confirmation's text, and where in it they stand.

/**
 * The trip the confirmation is for, to settle dates written without a year,
 * and the day it was written, when that is known.
 */
export type Around = { from: string; to: string; written?: string };

export type Found<Value> = { value: Value; index: number; end: number };

/** Removes one match that covers part of an earlier one. */
function withoutOverlaps<Value>(found: Found<Value>[]): Found<Value>[] {
  const kept: Found<Value>[] = [];
  for (const item of found.sort((a, b) => a.index - b.index)) {
    const last = kept.at(-1);
    if (!last || item.index >= last.end) kept.push(item);
  }
  return kept;
}

export const MONTH =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";
const MONTH_STARTS = [
  "jan",
  "feb",
  "mar",
  "apr",
  "may",
  "jun",
  "jul",
  "aug",
  "sep",
  "oct",
  "nov",
  "dec",
];

const monthNumber = (name: string) =>
  MONTH_STARTS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

function isoDay(year: number, month: number, dayOfMonth: number) {
  const date = new Date(Date.UTC(year, month - 1, dayOfMonth));
  const real =
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === dayOfMonth;
  return real ? date.toISOString().slice(0, 10) : null;
}

export const dayNumber = (day: string) =>
  Date.parse(`${day}T00:00:00Z`) / 86_400_000;

/**
 * A date written without a year is the next one after the day it was
 * written, so last winter's booking is not taken for this winter's. When
 * that day is not known, it belongs to the year that puts it on the trip,
 * or failing that nearest to it.
 */
function settleYear(month: number, dayOfMonth: number, around: Around) {
  if (around.written) {
    // A day's grace: it can still be yesterday where the booking is.
    const earliest = dayNumber(around.written) - 1;
    const year = Number(around.written.slice(0, 4));
    const next = [year, year + 1]
      .map((candidate) => isoDay(candidate, month, dayOfMonth))
      .find((day) => day !== null && dayNumber(day) >= earliest);
    if (next) return next;
  }
  const tripYear = Number(around.from.slice(0, 4));
  const candidates = [tripYear - 1, tripYear, tripYear + 1]
    .map((year) => isoDay(year, month, dayOfMonth))
    .filter((day): day is string => day !== null);
  const away = (day: string) =>
    Math.max(
      dayNumber(around.from) - dayNumber(day),
      dayNumber(day) - dayNumber(around.to),
      0,
    );
  return candidates.sort((a, b) => away(a) - away(b))[0] ?? null;
}

export function findDates(text: string, around: Around): Found<string>[] {
  const found: Found<string>[] = [];
  const add = (match: RegExpExecArray, day: string | null) => {
    if (day) {
      found.push({
        value: day,
        index: match.index,
        end: match.index + match[0].length,
      });
    }
  };
  const written = (month: string, dayOfMonth: string, year?: string) =>
    year
      ? isoDay(Number(year), monthNumber(month), Number(dayOfMonth))
      : settleYear(monthNumber(month), Number(dayOfMonth), around);

  // "January 1, 2027", "Jan 1", "Fri Jan 1 2027", "Jan 1st", and "JAN 01"
  // over "FRI" over "2027". A lower-case "may" is a verb, and a number
  // followed by a colon is a time.
  const monthFirst = new RegExp(
    `\\b${MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?![:\\d])(?:(?:,?\\s+(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*)?,?\\s+(\\d{4})\\b)?`,
    "gi",
  );
  for (const match of text.matchAll(monthFirst)) {
    if (match[1][0] !== match[1][0].toUpperCase()) continue;
    add(match, written(match[1], match[2], match[3]));
  }
  // "1 January 2027", "01JAN", "2 Jan", "01JAN27".
  const dayFirst = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*${MONTH}(?:(\\d{2})\\b|(?=DEPART)|\\b\\.?(?:,?\\s+(\\d{4})\\b)?)`,
    "gi",
  );
  for (const match of text.matchAll(dayFirst)) {
    if (match[2][0] !== match[2][0].toUpperCase()) continue;
    const year = match[3] ? `20${match[3]}` : match[4];
    add(match, written(match[2], match[1], year));
  }
  for (const match of text.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) {
    add(match, isoDay(Number(match[1]), Number(match[2]), Number(match[3])));
  }
  // "01/02/2027" is January 2: these are North American confirmations.
  for (const match of text.matchAll(
    /\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/g,
  )) {
    const year = Number(match[3].length === 2 ? `20${match[3]}` : match[3]);
    add(match, isoDay(year, Number(match[1]), Number(match[2])));
  }
  return withoutOverlaps(found);
}

const clock = (hours: number, minutes: number) =>
  `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;

export function findTimes(text: string): Found<string>[] {
  const found: Found<string>[] = [];
  for (const match of text.matchAll(
    /\b(\d{1,2})(?::([0-5]\d))?\s?([ap])\.?\s?m\b\.?/gi,
  )) {
    const hours = Number(match[1]);
    if (hours < 1 || hours > 12) continue;
    const afternoon = match[3].toLowerCase() === "p";
    found.push({
      value: clock((hours % 12) + (afternoon ? 12 : 0), Number(match[2] ?? 0)),
      index: match.index,
      end: match.index + match[0].length,
    });
  }
  for (const match of text.matchAll(/\b([01]?\d|2[0-3]):([0-5]\d)\b/g)) {
    found.push({
      value: clock(Number(match[1]), Number(match[2])),
      index: match.index,
      end: match.index + match[0].length,
    });
  }
  for (const match of text.matchAll(/\bnoon\b/gi)) {
    found.push({
      value: "12:00",
      index: match.index,
      end: match.index + match[0].length,
    });
  }
  // "7:30 PM" is found twice, once with its PM; the longer match starts at
  // the same place and is listed first, so it is the one kept.
  return withoutOverlaps(
    found.sort((a, b) => a.index - b.index || b.end - a.end),
  );
}
