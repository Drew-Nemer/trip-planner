import { guessActivityCategory } from "@/features/itinerary/quick-add";
import type { ActivityCategory } from "@/lib/database.types";

/**
 * Reads a booking confirmation as plain text and works out the plans in it.
 *
 * It is pattern matching, not AI: free, instant and private, and limited to
 * what confirmations usually look like. So everything it finds is shown to
 * the traveller to check before anything is saved, and what it cannot find
 * is left empty rather than guessed.
 *
 * The text can come from anywhere: pasted from an email or a web page today,
 * read from a connected mailbox later. HTML is accepted and stripped.
 */

/** One plan found in a confirmation, in the shape a plan is saved in. */
export type ReadPlan = {
  title: string;
  category: ActivityCategory;
  /** Null when no date was found; the traveller picks the day. */
  day: string | null;
  start_time: string | null;
  end_time: string | null;
  end_day: string | null;
  location: string | null;
  confirmation: string | null;
  phone: string | null;
  url: string | null;
  /** What it takes to get in or on board, when the confirmation is one. */
  entry: string | null;
  entry_ready: boolean;
  notes: string | null;
};

export type Reading = {
  /** Who the confirmation looks to be from: "Amtrak", "OpenTable", "a hotel". */
  source: string;
  plans: ReadPlan[];
};

/** The trip the confirmation is for, to settle dates written without a year. */
export type Around = { from: string; to: string };

type Found<Value> = { value: Value; index: number; end: number };

// ── Text ──────────────────────────────────────────────────────────────────

/** Plain lines out of whatever was pasted: an email, a web page, raw HTML. */
export function plainText(raw: string): string {
  return raw
    .replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d|\/td|\/th)\b[^>]*>/gi, "\n")
    .replace(/<[a-z/!][^>]*>/gi, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&(#39|rsquo|lsquo|apos);/gi, "'")
    .replace(/&quot;/gi, '"')
    .replace(/&(ndash|mdash);/gi, "-")
    .replace(/&rarr;/gi, "→")
    .replace(/[\u00a0\u2000-\u200b\u202f]/g, " ")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

const isShouting = (text: string) => !/[a-z]/.test(text);

/** "NEW YORK (PENN STATION), NY" as "New York (Penn Station), NY". */
function titled(text: string): string {
  if (!isShouting(text)) return text.trim();
  return text
    .toLowerCase()
    .replace(
      /(^|[\s(/-])([a-z])/g,
      (_, lead, letter) => lead + letter.toUpperCase(),
    )
    .replace(/, ([a-z]{2})$/i, (_, state) => `, ${state.toUpperCase()}`)
    .trim();
}

const clip = (text: string | null, max: number) =>
  text ? text.trim().slice(0, max).trim() || null : null;

/** Removes one match that covers part of an earlier one. */
function withoutOverlaps<Value>(found: Found<Value>[]): Found<Value>[] {
  const kept: Found<Value>[] = [];
  for (const item of found.sort((a, b) => a.index - b.index)) {
    const last = kept.at(-1);
    if (!last || item.index >= last.end) kept.push(item);
  }
  return kept;
}

// ── Dates and times ───────────────────────────────────────────────────────

const MONTH =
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

const dayNumber = (day: string) => Date.parse(`${day}T00:00:00Z`) / 86_400_000;

/**
 * A date written without a year belongs to the year that puts it on the
 * trip, or failing that nearest to it.
 */
function settleYear(month: number, dayOfMonth: number, around: Around) {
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

  // "January 1, 2027", "Jan 1", "Fri Jan 1 2027", "Jan 1st". A lower-case
  // "may" is a verb, and a number followed by a colon is a time.
  const monthFirst = new RegExp(
    `\\b${MONTH}\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?![:\\d])(?:,?\\s+(\\d{4})\\b)?`,
    "gi",
  );
  for (const match of text.matchAll(monthFirst)) {
    if (match[1][0] !== match[1][0].toUpperCase()) continue;
    add(match, written(match[1], match[2], match[3]));
  }
  // "1 January 2027", "01JAN", "2 Jan".
  const dayFirst = new RegExp(
    `\\b(\\d{1,2})(?:st|nd|rd|th)?\\s*${MONTH}\\b\\.?(?:,?\\s+(\\d{4})\\b)?`,
    "gi",
  );
  for (const match of text.matchAll(dayFirst)) {
    if (match[2][0] !== match[2][0].toUpperCase()) continue;
    add(match, written(match[2], match[1], match[3]));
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

// ── Details any confirmation can carry ────────────────────────────────────

/** The booking's own number or code. */
export function findConfirmation(text: string): string | null {
  const label =
    /\b(?:confirmation|reservation|booking|record locator|itinerary|order|reference|conf\b\.?|pnr)(?![a-z])/gi;
  const qualifier = "(?:number|code|no\\.?|num\\.?|id|locator|reference|ref)";
  // Each label is tried on its own, so "Order Confirmation #W482" is read
  // from "Confirmation" after "Order" turns out to be followed by a word.
  const afterLabels = [...text.matchAll(label)].map((match) =>
    text.slice(
      match.index + match[0].length,
      match.index + match[0].length + 60,
    ),
  );
  // With a digit in it, a code is unmistakable.
  const numbered = new RegExp(
    `^\\s*${qualifier}?\\s*(?:is\\b|[:#-])?\\s*#?\\s*([A-Za-z0-9][A-Za-z0-9.-]{3,19})(?![A-Za-z0-9])`,
    "i",
  );
  for (const rest of afterLabels) {
    const code = numbered.exec(rest)?.[1].replace(/\.$/, "");
    const looksLikeCode =
      code !== undefined &&
      /\d/.test(code) &&
      code === code.toUpperCase() &&
      !/^\d{4}-\d{2}-\d{2}$/.test(code) &&
      !/^\d{1,2}[-.]\d{1,2}[-.]\d{2,4}$/.test(code);
    if (looksLikeCode) return code;
  }
  // Airline codes are often six letters, which only count when labelled.
  const lettered = new RegExp(
    `^\\s*(?:${qualifier}\\s*(?:is\\b|[:#-])?|is\\b|[:#-])\\s*#?\\s*([A-Za-z]{6})\\b`,
    "i",
  );
  for (const rest of afterLabels) {
    const code = lettered.exec(rest)?.[1];
    if (code && code === code.toUpperCase()) return code;
  }
  return null;
}

export function findPhone(text: string): string | null {
  return (
    text.match(/(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b/)?.[0] ??
    null
  );
}

const STREET =
  "(?:Road|Rd|Street|St|Avenue|Ave|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Highway|Hwy|Route|Rte|Court|Ct|Place|Pl|Parkway|Pkwy|Trail|Trl|Square|Sq|Circle|Cir|Terrace|Turnpike|Pike|Plaza|Broadway)";

/** A street address, with its town and state when they follow it. */
export function findAddress(text: string): string | null {
  const street = new RegExp(
    `\\b\\d{1,6} +(?:[A-Za-z0-9.'-]+ +){0,5}?${STREET}\\b\\.?(?: +(?:N|S|E|W|NE|NW|SE|SW)\\b)?(?:,? *(?:Suite|Ste|Unit|#) *[A-Za-z0-9-]+)?`,
  );
  const match = street.exec(text);
  if (!match) return null;
  const rest = text.slice(match.index + match[0].length);
  const town = /^[,\s]*([A-Za-z .'-]{2,40}),\s*([A-Z]{2})\b(\s+\d{5})?/.exec(
    rest,
  );
  const address = town
    ? `${match[0]}, ${town[1].trim()}, ${town[2]}${town[3] ?? ""}`
    : match[0];
  return address.replace(/\s+/g, " ").trim();
}

function findLink(text: string): string | null {
  return text.match(/https?:\/\/[^\s<>"')]+/i)?.[0] ?? null;
}

function partySize(text: string): string | null {
  const size =
    text.match(/\b(?:party of|table for|guests?:?|for)\s+(\d{1,2})\b/i)?.[1] ??
    text.match(/\b(\d{1,2})\s+(?:guests|people|diners|adults)\b/i)?.[1];
  return size ? `Table for ${size}` : null;
}

const DAY_OR_MONTH =
  "mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
// A date, or a word that starts a sentence about the booking. "Sun Valley
// Lodge" and "Marriott" are names: only a day or month followed by more of a
// date, or by nothing, is not.
const NOT_A_NAME = new RegExp(
  `^(?:(?:${DAY_OR_MONTH})\\b[\\s,.]*(?:\\d|$|(?:${DAY_OR_MONTH})\\b)|(?:you|your|the following|tonight|today|tomorrow)\\b)`,
  "i",
);

/** The first of the patterns to find a believable name. */
function nameFrom(text: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const name = pattern
      .exec(text)?.[1]
      ?.trim()
      .replace(/[\s,.!:-]+$/, "")
      // "at the Fieldstone Lodge" is Fieldstone Lodge; "The Snowline Inn"
      // keeps its capital The.
      .replace(/^the\s+/, "");
    if (name && name.length >= 2 && !NOT_A_NAME.test(name)) return name;
  }
  return null;
}

const blank: Omit<ReadPlan, "title" | "category"> = {
  day: null,
  start_time: null,
  end_time: null,
  end_day: null,
  location: null,
  confirmation: null,
  phone: null,
  url: null,
  entry: null,
  entry_ready: false,
  notes: null,
};

/** Trims every field to what a plan can hold. */
function tidy(plan: ReadPlan): ReadPlan {
  return {
    ...plan,
    title: clip(plan.title, 120) ?? "Reservation",
    location: clip(plan.location, 300),
    confirmation: clip(plan.confirmation, 80),
    phone: clip(plan.phone, 40),
    url: plan.url && plan.url.length <= 500 ? plan.url : null,
    entry: clip(plan.entry, 120),
    notes: clip(plan.notes, 2000),
  };
}

/** The part of the text a segment owns: from its marker to the next one. */
function windows(text: string, markers: number[], reach = 600): string[] {
  return markers.map((start, index) =>
    text.slice(start, Math.min(markers[index + 1] ?? Infinity, start + reach)),
  );
}

/** The last date written shortly before a point in the text. */
function dateJustBefore(dates: Found<string>[], index: number, within = 200) {
  return dates.findLast(
    (date) => date.end <= index && index - date.end < within,
  )?.value;
}

// ── Trains ────────────────────────────────────────────────────────────────

const STATION = "[A-Z][A-Za-z .'()/&-]*?,\\s?[A-Z]{2}";
const ROUTE = new RegExp(`(${STATION})\\s+-\\s+(${STATION})(?![A-Za-z])`);

function readTrain(text: string, around: Around): Reading {
  const dates = findDates(text, around);
  const confirmation = findConfirmation(text);
  const numbered = [...text.matchAll(/\btrain\s*#?\s*(\d{1,4})\b/gi)];
  const departures = [...text.matchAll(/\bdeparts?\b/gi)];
  const markers = (numbered.length > 0 ? numbered : departures).map(
    (match) => match.index,
  );
  if (markers.length === 0) markers.push(0);
  const wholeRoute = ROUTE.exec(text);

  const plans: ReadPlan[] = [];
  windows(text, markers).forEach((part, index) => {
    const route = ROUTE.exec(part) ?? wholeRoute;
    const from = route && titled(route[1].replace(/^TRAIN\s+/i, ""));
    // "New York (Penn Station), NY" is found on a map as "Penn Station, New
    // York, NY".
    const station =
      from?.replace(/^(.+?) \((.+?)\), ([A-Z]{2})$/, "$2, $1, $3") ?? null;
    const to = route && titled(route[2]);
    const [departs, arrives] = findTimes(part);
    const day =
      findDates(part, around)[0]?.value ??
      dateJustBefore(dates, markers[index]) ??
      dates[0]?.value ??
      null;
    const number = numbered[index]?.[1];
    // A summary line and a details line can name the same train twice.
    const again = plans.some(
      (plan) =>
        plan.day === day &&
        plan.start_time === (departs?.value ?? null) &&
        plan.location === station,
    );
    if (again) return;
    plans.push(
      tidy({
        ...blank,
        title: to ? `Train to ${to.replace(/,\s?[A-Z]{2}$/, "")}` : "Train",
        category: "travel",
        day,
        start_time: departs?.value ?? null,
        end_time: arrives?.value ?? null,
        location: station,
        confirmation,
        entry: "Amtrak eTicket",
        entry_ready: true,
        notes:
          [number && `Amtrak train ${number}`, from && to && `${from} to ${to}`]
            .filter(Boolean)
            .join(" · ") || null,
      }),
    );
  });
  return { source: "Amtrak", plans };
}

// ── Flights ───────────────────────────────────────────────────────────────

const CARRIERS: Record<string, string> = {
  DL: "Delta",
  UA: "United",
  AA: "American",
  B6: "JetBlue",
  WN: "Southwest",
  AS: "Alaska",
  NK: "Spirit",
  F9: "Frontier",
  HA: "Hawaiian",
  AC: "Air Canada",
  WS: "WestJet",
  MX: "Breeze",
  G4: "Allegiant",
  SY: "Sun Country",
  "9K": "Cape Air",
  PD: "Porter",
};
const CARRIER_NAMES = Object.values(CARRIERS).join("|");
const CARRIER_CODES = Object.keys(CARRIERS).join("|");
const FLIGHT = new RegExp(
  `(?:\\b(${CARRIER_NAMES})(?:\\s+Air\\s?lines)?\\s+(?:flight\\s*)?#?\\s*|\\b(${CARRIER_CODES})\\s?|\\bflight\\s*(?:number|no\\.?|#)?\\s*:?\\s*)(\\d{1,4})\\b(?!\\s+of\\b)`,
  "gi",
);
const NOT_AN_AIRPORT = new Set([
  "MON",
  "TUE",
  "WED",
  "THU",
  "FRI",
  "SAT",
  "SUN",
  "JAN",
  "FEB",
  "MAR",
  "APR",
  "MAY",
  "JUN",
  "JUL",
  "AUG",
  "SEP",
  "OCT",
  "NOV",
  "DEC",
  "USA",
  "EST",
  "EDT",
  "PST",
  "PDT",
  "CST",
  "CDT",
]);

function airports(part: string): [string, string] | null {
  const bracketed = [...part.matchAll(/\(([A-Z]{3})\)/g)]
    .map((match) => match[1])
    .filter((code) => !NOT_AN_AIRPORT.has(code));
  if (bracketed.length >= 2 && bracketed[0] !== bracketed[1]) {
    return [bracketed[0], bracketed[1]];
  }
  for (const match of part.matchAll(
    /\b([A-Z]{3})\s*(?:→|->|>|-|\bto\b)\s*([A-Z]{3})\b/g,
  )) {
    if (!NOT_AN_AIRPORT.has(match[1]) && !NOT_AN_AIRPORT.has(match[2])) {
      return [match[1], match[2]];
    }
  }
  return null;
}

function flightMarkers(text: string) {
  return [...text.matchAll(FLIGHT)].filter(
    // "as 24 hours" is not Alaska flight 24: a code is written in capitals.
    (match) => !match[2] || match[2] === match[2].toUpperCase(),
  );
}

function readFlight(text: string, around: Around): Reading {
  const dates = findDates(text, around);
  const confirmation = findConfirmation(text);
  const markers = flightMarkers(text);
  const named = new RegExp(`\\b(${CARRIER_NAMES})\\b`, "i").exec(text)?.[1];
  // Some airlines write the date above each flight and some after it. The
  // first flight settles which, so the second is not given the first's date.
  const first = markers[0]?.index ?? 0;
  const dateComesFirst = dates.some(
    (date) => date.end <= first && first - date.end < 120,
  );
  const plans: ReadPlan[] = [];
  windows(
    text,
    markers.map((match) => match.index),
    500,
  ).forEach((part, index) => {
    const marker = markers[index];
    const carrier =
      (marker[2] && CARRIERS[marker[2].toUpperCase()]) ||
      (marker[1] && titled(marker[1])) ||
      (named && titled(named)) ||
      null;
    const number = marker[3];
    const ends = airports(part);
    const [departs, arrives] = findTimes(part);
    const day =
      (dateComesFirst
        ? dateJustBefore(dates, marker.index, 500)
        : findDates(part, around)[0]?.value) ??
      dates[0]?.value ??
      null;
    // The same flight is usually named in a summary and again in detail.
    const known = plans.find(
      (plan) => plan.notes?.includes(` ${number}`) && plan.day === day,
    );
    if (known) {
      known.start_time ??= departs?.value ?? null;
      known.end_time ??= arrives?.value ?? null;
      return;
    }
    plans.push(
      tidy({
        ...blank,
        title: ends ? `Flight to ${ends[1]}` : `Flight ${number}`,
        category: "travel",
        day,
        start_time: departs?.value ?? null,
        end_time: arrives?.value ?? null,
        location: ends ? `${ends[0]} airport` : null,
        confirmation,
        entry: "Boarding pass",
        notes: [
          `${carrier ?? "Flight"} ${number}`,
          ends && `${ends[0]} to ${ends[1]}`,
        ]
          .filter(Boolean)
          .join(" · "),
      }),
    );
  });
  return { source: named ? titled(named) : "an airline", plans };
}

// ── Places to stay ────────────────────────────────────────────────────────

const STAY_WORD =
  "Hotel|Inn|Lodge|Resort|Suites|Motel|Hostel|B&B|Cabin|Chalet|Cottage|House|Guesthouse|Retreat";

function readStay(text: string, around: Around): Reading {
  // Every "check-in", "arrival", "check-out" or "departure" owns the text up
  // to the next such word. A date and a time are each taken from the first
  // piece of the right kind that has one, so "Arrival: Friday, April 9" and
  // "Check-in time: 4:00 PM" three lines later belong together.
  const labels = [
    ...text.matchAll(
      /\b(?:(check[\s-]?in|arrival|arriving|arrive)|(check[\s-]?out|departure|departing|depart))\b/gi,
    ),
  ].map((match) => ({ at: match.index, arriving: match[1] !== undefined }));
  const pieces = labels.map(({ at, arriving }, index) => ({
    arriving,
    text: text.slice(at, Math.min(labels[index + 1]?.at ?? at + 160, at + 160)),
  }));
  const first = <Value>(
    arriving: boolean,
    find: (piece: string) => Found<Value>[],
  ): Value | null => {
    for (const piece of pieces) {
      if (piece.arriving !== arriving) continue;
      const found = find(piece.text)[0];
      if (found) return found.value;
    }
    return null;
  };
  const dates = (piece: string) => findDates(piece, around);
  let day = first(true, dates);
  let checkIn = first(true, findTimes);
  let endDay = first(false, dates);
  let checkOut = first(false, findTimes);
  if (!day) {
    // Laid out as a table: both headings first, then both dates.
    const after = text.slice(labels[0]?.at ?? 0);
    const [arrives, leaves] = findDates(after, around);
    const [early, late] = findTimes(after);
    day = arrives?.value ?? null;
    endDay = leaves?.value ?? null;
    checkIn = early?.value ?? null;
    checkOut = late?.value ?? null;
  }
  if (day && endDay && endDay < day) endDay = null;

  const end = "(?=\\s+(?:is|has|was|on|for|from)\\b|[.,!:\\n]|$)";
  const name =
    nameFrom(text, [
      new RegExp(
        `(?:reservation|booking|stay|room)\\s+(?:at|with)\\s+(?:the\\s+)?([A-Z][^\\n.,!:]{2,60}?)${end}`,
      ),
      new RegExp(
        `thank you for (?:choosing|booking with|booking|staying at|staying with)\\s+([A-Z][^\\n.,!:]{2,60}?)${end}`,
        "i",
      ),
      new RegExp(`welcome to\\s+([A-Z][^\\n.,!:]{2,60}?)${end}`, "i"),
      /(?:hotel|property|lodging)(?: name)?\s*:\s*([^\n]{2,60})/i,
      new RegExp(
        `^((?:[A-Z][A-Za-z'&.-]*\\s+){0,4}(?:${STAY_WORD})(?:\\s+(?:(?:at|of|on|by|in|and|the|de|du|la|le)\\s+){0,2}[A-Z][A-Za-z'&.-]*){0,4})(?:\\s*\\([^)\\n]{1,30}\\))?$`,
        "m",
      ),
    ]) ?? "Place to stay";

  return {
    source: "a place to stay",
    plans: [
      tidy({
        ...blank,
        title: name,
        category: "lodging",
        day,
        start_time: checkIn,
        end_time: checkOut,
        end_day: endDay,
        location: findAddress(text),
        confirmation: findConfirmation(text),
        phone: findPhone(text),
      }),
    ],
  };
}

// ── Tables ────────────────────────────────────────────────────────────────

function meal(time: string | null): string {
  if (!time) return "Reservation";
  if (time < "11:00") return "Breakfast";
  if (time < "16:00") return "Lunch";
  return "Dinner";
}

function readTable(text: string, around: Around, source: string): Reading {
  const date = findDates(text, around)[0];
  // The time that goes with the date, not one from the small print.
  const times = findTimes(text);
  const time =
    (date && times.find((found) => found.index >= date.index)) ?? times[0];
  const end = "(?=\\s+(?:is|has|was|on|for|at)\\b|[.,!:\\n]|$)";
  const lines = text.split("\n");
  const dateLine = date
    ? text.slice(0, date.index).split("\n").length - 1
    : lines.length;
  const looksLikeAName = (line: string) =>
    line.length <= 50 &&
    /^[A-Z0-9]/.test(line) &&
    !/\d{3}|[:@]|\b(reservation|confirmed|confirmation|booked|party|table|guests?|thank|hello|hi|dear|your|you're|you are|opentable|resy|see you|all set)\b/i.test(
      line,
    ) &&
    !NOT_A_NAME.test(line);
  const name =
    nameFrom(text, [
      new RegExp(
        `(?:reservation|table|booking)\\s+(?:confirmation\\s+)?(?:at|for)\\s+([A-Z][^\\n.,!:]{1,60}?)${end}`,
      ),
      new RegExp(
        `you(?:'re| are) (?:booked|going|confirmed|all set)(?: (?:at|to|for))?\\s+([A-Z][^\\n.,!:]{1,60}?)${end}`,
      ),
      new RegExp(`see you at\\s+([A-Z][^\\n.,!:]{1,60}?)${end}`, "i"),
    ]) ??
    // Or it stands on a line of its own just above the date.
    lines.slice(Math.max(dateLine - 4, 0), dateLine).findLast(looksLikeAName) ??
    lines.slice(dateLine + 1, dateLine + 4).find(looksLikeAName) ??
    null;
  const what = meal(time?.value ?? null);
  return {
    source,
    plans: [
      tidy({
        ...blank,
        title: name ? `${what} at ${name}` : `${what} reservation`,
        category: "food",
        day: date?.value ?? null,
        start_time: time?.value ?? null,
        location: findAddress(text),
        confirmation: findConfirmation(text),
        phone: findPhone(text),
        notes: partySize(text),
      }),
    ],
  };
}

// ── Lift tickets and passes ───────────────────────────────────────────────

const PASS = /\b(lift ticket|lift access|day pass|ski pass|day ticket)s?\b/i;

function readPass(text: string, around: Around): Reading {
  const validAt = text.search(/\b(valid|date of visit|visit date|for use)\b/i);
  const day =
    findDates(validAt < 0 ? "" : text.slice(validAt, validAt + 120), around)[0]
      ?.value ??
    findDates(text, around)[0]?.value ??
    null;
  const resort = nameFrom(text, [
    /\b((?:[A-Z][A-Za-z'.-]+\s+){1,3}(?:Mountain Resort|Ski Resort|Ski Area|Resort|Mountain|Basin))\b/,
  ]);
  const ticket = text
    .match(
      /\b((?:[A-Z0-9][\w-]*\s+){0,4}(?:Lift Ticket|Lift Access|Day Pass|Ski Pass|Day Ticket))\b/,
    )?.[1]
    ?.replace(/^\d+\s*x?\s+/i, "");
  return {
    source: resort ?? "a ski resort",
    plans: [
      tidy({
        ...blank,
        title: resort ? `Ski at ${resort}` : "Ski day",
        category: "activity",
        day,
        confirmation: findConfirmation(text),
        entry: ticket ?? "Lift ticket",
        entry_ready: true,
        location: findAddress(text),
      }),
    ],
  };
}

// ── Anything else ─────────────────────────────────────────────────────────

function readAnything(text: string, around: Around): Reading | null {
  const date = findDates(text, around)[0];
  const times = findTimes(text);
  const time =
    (date && times.find((found) => found.index >= date.index)) ?? times[0];
  const confirmation = findConfirmation(text);
  if (!date && !time && !confirmation) return null;
  const subject = /^subject:\s*(.+)$/im.exec(text)?.[1];
  const title = (subject ?? text.split("\n")[0])
    .replace(/^((re|fwd?):\s*)+/i, "")
    .replace(/^your\s+/i, "")
    .replace(/\s*[-:|]?\s*(is\s+)?(confirmed|confirmation)\b.*$/i, "")
    .trim();
  return {
    source: "a booking",
    plans: [
      tidy({
        ...blank,
        title: title ? title[0].toUpperCase() + title.slice(1) : "Reservation",
        category: guessActivityCategory(title),
        day: date?.value ?? null,
        start_time: time?.value ?? null,
        location: findAddress(text),
        confirmation,
        phone: findPhone(text),
        url: findLink(text),
      }),
    ],
  };
}

/**
 * The plans in a confirmation, or null when nothing in the text looks like
 * a booking at all.
 */
export function readConfirmation(raw: string, around: Around): Reading | null {
  const text = plainText(raw);
  if (!text) return null;
  const reading = (() => {
    if (/\bamtrak\b/i.test(text)) return readTrain(text, around);
    if (/\bopentable\b/i.test(text)) {
      return readTable(text, around, "OpenTable");
    }
    if (/\bresy\b/i.test(text)) return readTable(text, around, "Resy");
    if (flightMarkers(text).length > 0) return readFlight(text, around);
    if (/\bcheck[\s-]?in\b/i.test(text) && /\bcheck[\s-]?out\b/i.test(text)) {
      return readStay(text, around);
    }
    if (
      /\barrival\b/i.test(text) &&
      /\bdeparture\b/i.test(text) &&
      /\b(rooms?|nights?|guests?|hotel|inn|lodge|resort)\b/i.test(text)
    ) {
      return readStay(text, around);
    }
    if (PASS.test(text)) return readPass(text, around);
    if (/\b(table for|party of|your table|dinner reservation)\b/i.test(text)) {
      return readTable(text, around, "a restaurant");
    }
    return readAnything(text, around);
  })();
  return reading && reading.plans.length > 0 ? reading : null;
}
