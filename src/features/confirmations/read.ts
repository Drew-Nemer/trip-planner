import { guessActivityCategory } from "@/features/itinerary/quick-add";
import type { ActivityCategory } from "@/lib/database.types";
import { decoded } from "./html";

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

/**
 * The trip the confirmation is for, to settle dates written without a year,
 * and the day it was written, when that is known.
 */
export type Around = { from: string; to: string; written?: string };

type Found<Value> = { value: Value; index: number; end: number };

// ── Text ──────────────────────────────────────────────────────────────────

/** Plain lines out of whatever was pasted: an email, a web page, raw HTML. */
export function plainText(raw: string): string {
  const lines = raw
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(head|title|style|script)\b[\s\S]*?<\/\1>/gi, " ")
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d|\/td|\/th)\b[^>]*>/gi, "\n")
    .replace(/<[a-z/!][^>]*>/gi, " ")
    .replace(/^\s*-->\s*$/gm, "");
  return decoded(lines)
    .replace(/[\u00a0\u2000-\u200b\u202f]/g, " ")
    .replace(/\u00ad|\u034f|\u200c|\u200d|\u2060|\ufeff/g, "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n");
}

/**
 * A forwarded email without the header its mail app put in: who sent it and
 * its own subject go on top, and the day it was first sent is the day the
 * booking was written, never the day of the booking.
 */
function unforwarded(
  text: string,
  around: Around,
): { text: string; around: Around } {
  const header =
    /^(?:-+ ?Forwarded message ?-+|Begin forwarded message:)\n((?:(?:From|Date|Sent|Subject|To|Cc|Reply-To): ?.*\n)+)/im.exec(
      text,
    );
  if (!header) return { text, around };
  const line = (name: string) =>
    new RegExp(`^(?:${name}): ?(.*)$`, "im").exec(header[1])?.[1].trim() ?? "";
  const body = text.slice(header.index + header[0].length);
  // Read back by a deeper forward's header first, if it holds another.
  const inner = unforwarded(body, around);
  if (inner.text !== body) return inner;
  const sent = findDates(line("Date|Sent"), around)[0]?.value;
  return {
    text: [
      line("From")
        .replace(/<[^>]*>/g, "")
        .trim(),
      `Subject: ${line("Subject")}`,
      body,
    ].join("\n"),
    around: sent ? { ...around, written: sent } : around,
  };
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
    `^\\s*${qualifier}?\\s*(?:is\\b)?[\\s:#-]*([A-Za-z0-9][A-Za-z0-9.-]{3,19})(?![A-Za-z0-9])`,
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
    `^\\s*(?:${qualifier}\\s*(?:is\\b)?|is\\b|[:#-])[\\s:#-]*([A-Za-z]{6})\\b`,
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
    text.match(
      // One from abroad starts with its country: "+33 1 40 00 01 42".
      /(?:\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b|\+[2-9]\d{0,2}(?:[ .()-]{0,2}\d){7,12}\b/,
    )?.[0] ?? null
  );
}

const STREET =
  "(?:Road|Rd|Street|St|Avenue(?: [A-Z]\\b(?! ?[a-z]))?|Ave|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Highway|Hwy|Route|Rte|Court|Ct|Place|Pl|Parkway|Pkwy|Trail|Trl|Square|Sq|Circle|Cir|Terrace|Turnpike|Pike|Plaza|Broadway)";

// "9, rue Exemple, 75009 Paris", or the postcode on the line below.
const FRENCH_STREET =
  /\b\d{1,4}(?: ?(?:bis|ter))?,? (?:[Rr]ue|[Aa]venue|[Bb]oulevard|[Pp]lace|[Qq]uai|[Ii]mpasse)(?: (?:d[eu]s?|la|les?|l'|d'|et|\p{Lu})[\p{L}'.-]*){1,7}/u;
const FRENCH_TOWN = /^,?\s+\d{5} \p{Lu}[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)*/u;

function findFrenchAddress(text: string): Found<string> | null {
  const street = FRENCH_STREET.exec(text);
  if (!street) return null;
  const end = street.index + street[0].length;
  const town = FRENCH_TOWN.exec(text.slice(end));
  return {
    value: street[0] + (town?.[0].replace(/^,?\s*\n/, ", ") ?? ""),
    index: street.index,
    end,
  };
}

/** A street address, with its town and state when they follow it. */
export function findAddress(text: string): string | null {
  const street = new RegExp(
    `\\b\\d{1,6} +(?:[A-Za-z0-9.'-]+ +){0,5}?${STREET}\\b\\.?(?: +(?:N|S|E|W|NE|NW|SE|SW)\\b)?(?:,? *(?:Suite|Ste|Unit|#) *[A-Za-z0-9-]+)?`,
  );
  const match = street.exec(text);
  const french = findFrenchAddress(text);
  if (!match) return french?.value ?? null;
  const rest = text.slice(match.index + match[0].length);
  const town = /^[,\s]*([A-Za-z .'-]{2,40}),\s*([A-Z]{2})\b(\s+\d{5})?/.exec(
    rest,
  );
  // Whichever comes first: a company's own address is in the small print.
  if (
    french &&
    (french.index < match.index || (french.index === match.index && !town))
  ) {
    return french.value;
  }
  const address = town
    ? `${match[0]}, ${town[1].trim()}, ${town[2]}${town[3] ?? ""}`
    : match[0];
  return address.replace(/\s+/g, " ").trim();
}

function findLink(text: string): string | null {
  return text.match(/https?:\/\/[^\s<>"')]+/i)?.[0] ?? null;
}

// "For 15 minutes" and "for 2 January" say how long and when, not how many.
const NOT_HOW_MANY = `(?!\\s*(?:[:.%/]|-?\\s*(?:min|hour|hr|day|night|week|month|year|a\\.?m|p\\.?m)|${MONTH}\\b))`;
const PARTY = [
  `\\b(?:party of|table for|guests?:?)\\s+(\\d{1,2})\\b${NOT_HOW_MANY}`,
  // Not the "up to 6 guests" of the small print.
  "(?<!\\b(?:to|than|over|of)\\s)\\b(\\d{1,2})\\s+(?:guests|people|diners|adults)\\b",
  `\\bfor\\s+(\\d{1,2})\\b${NOT_HOW_MANY}`,
].map((pattern) => new RegExp(pattern, "i"));

function partySize(text: string): string | null {
  for (const pattern of PARTY) {
    const size = pattern.exec(text)?.[1];
    if (size) return `Table for ${size}`;
  }
  return null;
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
    // "12 Saturday" out of "for 12 Saturday" is no name either.
    const words = name?.replace(/^\d+\s+/, "") ?? "";
    if (name && name.length >= 2 && !NOT_A_NAME.test(words)) return name;
  }
  return null;
}

export const blank: Omit<ReadPlan, "title" | "category"> = {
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
export function tidy(plan: ReadPlan): ReadPlan {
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
    // A refund, or an offer to upgrade, is mail about a train and no ticket.
    if (!to && !number) return;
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
// These codes only count with the number run on, as "U21234": apart, "BA 12"
// or "FR 55" can be part of a tax number or an address.
const ABROAD: Record<string, string> = {
  U2: "easyJet",
  FR: "Ryanair",
  BA: "British Airways",
  AF: "Air France",
  LH: "Lufthansa",
  KL: "KLM",
  EI: "Aer Lingus",
  FI: "Icelandair",
  IB: "Iberia",
  VY: "Vueling",
  VS: "Virgin Atlantic",
  AZ: "ITA Airways",
  TP: "TAP",
  LX: "Swiss",
};
const CARRIER_NAMES = [
  ...Object.values(CARRIERS),
  ...Object.values(ABROAD),
].join("|");
const CARRIER_CODES = Object.keys(CARRIERS).join("|");
const CODES_ABROAD = Object.keys(ABROAD).join("|");
const FLIGHT = new RegExp(
  `(?:\\b(${CARRIER_NAMES})(?:\\s+Air\\s?lines)?\\s+(?:flight\\s*)?#?\\s*|\\b((?:${CARRIER_CODES})(?=\\s?\\d)|(?:${CODES_ABROAD})(?=\\d))\\s?|\\bflight\\s*(?:number|no\\.?|#)?\\s*:?\\s*)(\\d{1,4})\\b(?!\\s+of\\b)`,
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
  // "NEW YORK" over "07:35AM", then "BURLINGTON" over "08:50AM".
  const cities = [
    ...part.matchAll(
      /^(?!(?:[Dd]epart|DEPART|[Aa]rriv|ARRIV|[Cc]heck|CHECK|[Bb]oard|BOARD))([A-Z][A-Za-z .,'-]{2,40})\n\d{1,2}:\d{2}\s?[AaPp]\.?[Mm]/gm,
    ),
  ].map((match) => titled(match[1]));
  return cities.length >= 2 && cities[0] !== cities[1]
    ? [cities[0], cities[1]]
    : null;
}

function flightMarkers(text: string) {
  const all = [...text.matchAll(FLIGHT)].filter(
    // "as 24 hours" is not Alaska flight 24: a code is written in capitals.
    (match) => !match[2] || match[2] === match[2].toUpperCase(),
  );
  // A receipt can list its flights once with their seats and again with
  // their times. Only the second says when they are.
  const timed = windows(
    text,
    all.map((match) => match.index),
    500,
  ).map((part) => findTimes(part).length > 0);
  return all.filter(
    (match, at) =>
      timed[at] ||
      !all.some((other, place) => timed[place] && other[3] === match[3]),
  );
}

function readFlight(text: string, around: Around): Reading {
  const dates = findDates(text, around);
  // The airline's own code comes before the number of whoever sold it.
  const confirmation =
    /\b(?:[Bb]ooking [Rr]eference|[Rr]ecord [Ll]ocator)\W{1,3}([A-Z0-9]{5,8})\b/.exec(
      text,
    )?.[1] ?? findConfirmation(text);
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
  ).forEach((after, index) => {
    const marker = markers[index];
    // Some print the number last, below the route and the times.
    const before = text.slice(
      Math.max(
        marker.index - 300,
        index > 0 ? markers[index - 1].index + markers[index - 1][0].length : 0,
      ),
      marker.index,
    );
    const numberLast =
      findTimes(after).length === 0 &&
      findTimes(before).length > 1 &&
      airports(before) !== null;
    const part = numberLast ? before : after;
    const code = marker[2]?.toUpperCase();
    const carrier =
      (code && (CARRIERS[code] ?? ABROAD[code])) ||
      (marker[1] && titled(marker[1])) ||
      (named && titled(named)) ||
      null;
    const number = marker[3];
    const ends = airports(part);
    const [departs, arrives] = findTimes(part);
    const day =
      (dateComesFirst && !numberLast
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

/** Leaves on or after the day it starts, and within two months of it. */
const plausibleStay = (day: string, endDay: string) =>
  endDay >= day && dayNumber(endDay) - dayNumber(day) <= 60;

/** The name printed on the line over a street address. */
function nameAboveAddress(text: string): string | null {
  const lines = text.split("\n");
  const at = lines.findIndex(
    (line) => /^\d{1,6} /.test(line) && findAddress(line) !== null,
  );
  const above = lines[at - 1];
  const named =
    above !== undefined &&
    above.length <= 60 &&
    /^[A-Z]/.test(above) &&
    !/[:@|!?]|\d{3}|\b(address|location|directions|details|contact|map|your|confirmed|reservation|booking)\b/i.test(
      above,
    ) &&
    !NOT_A_NAME.test(above);
  return named ? above : null;
}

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
  // Some print both dates large, above a "Check-in" that has only its time.
  const above =
    pieces[0] && dates(pieces[0].text).length === 0
      ? dates(text.slice(0, labels[0].at)).slice(-2)
      : [];
  const [came, went] = above.map((found) => found.value);
  const stacked = went !== undefined && plausibleStay(came, went);
  let day = stacked ? came : first(true, dates);
  let checkIn = first(true, findTimes);
  let endDay = stacked ? went : first(false, dates);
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
  if (day && endDay && !plausibleStay(day, endDay)) endDay = null;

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
      // Expedia and its sister sites print it over their own number.
      /^([A-Z][^\n:]{2,80})\n(?:Expedia|Hotels\.com|Vrbo|Orbitz|Travelocity) itinerary\b/im,
    ]) ??
    nameAboveAddress(text) ??
    nameFrom(text, [
      new RegExp(
        `^((?:[A-Z][A-Za-z'&.-]* +){0,4}(?:${STAY_WORD})(?: +(?:(?:at|of|on|by|in|and|the|de|du|la|le) +){0,2}[A-Z][A-Za-z'&.-]*){0,4})(?: *\\([^)\\n]{1,30}\\))?$`,
        "m",
      ),
    ]) ??
    "Place to stay";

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

export function meal(time: string | null): string {
  if (!time) return "Reservation";
  if (time < "11:00") return "Breakfast";
  if (time < "16:00") return "Lunch";
  return "Dinner";
}

/** Words that make it an outing, however many people are going. */
const OUTING =
  /\b(rides?|tours?|lessons?|class(es)?|rentals?|tickets?|spa|massage|tubing|skating|skiing|snowshoe\w*|hikes?|show|concert)\b/i;

/** Says so, or is a reservation for a number of people at a time. */
function isTable(text: string): boolean {
  if (/\b(table for|party of|your table|dinner reservation)\b/i.test(text)) {
    return true;
  }
  const opening = text.split("\n").slice(0, 3).join("\n");
  return (
    /\breservation\b/i.test(text) &&
    /\b\d{1,2}\s+(guests|people|diners)\b/i.test(text) &&
    findTimes(text).length > 0 &&
    !OUTING.test(opening)
  );
}

function readTable(text: string, around: Around, source: string): Reading {
  const date = findDates(text, around)[0];
  // The time that goes with the date, not one from the small print.
  const times = findTimes(text);
  const time =
    (date && times.find((found) => found.index >= date.index)) ?? times[0];
  const end = "(?=\\s+(?:is|has|was|on|for|at)\\b|\\s*[.,!:|\\n]|$)";
  const lines = text.split("\n");
  const dateLine = date
    ? text.slice(0, date.index).split("\n").length - 1
    : lines.length;
  const looksLikeAName = (line: string) =>
    line.length <= 50 &&
    /^[A-Z0-9]/.test(line) &&
    !/\d{3}|[:@|]|\b(menu|directions|calendar|modify|cancel|contact|reservation|confirmed|confirmation|booked|party|table|guests?|thank|hello|hi|dear|your|you're|you are|opentable|resy|see you|all set)\b/i.test(
      line,
    ) &&
    !NOT_A_NAME.test(line);
  const name =
    nameFrom(text, [
      new RegExp(
        // "1799 Copper Kettle" is a name; "for 12 guests" is not.
        `(?:[Rr]eservation|[Tt]able|[Bb]ooking)\\s+(?:[Cc]onfirm(?:ation|ed)\\s+)?(?:at|for)\\s+((?:\\d{2,}\\s+)?[A-Z][^\\n.,!:|]{1,60}?)${end}`,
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
export function readConfirmation(raw: string, nearby: Around): Reading | null {
  const plain = plainText(raw);
  if (!plain) return null;
  const { text, around } = unforwarded(plain, nearby);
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
    if (isTable(text)) return readTable(text, around, "a restaurant");
    return readAnything(text, around);
  })();
  return reading && reading.plans.length > 0 ? reading : null;
}
