import { findCancelBy } from "@/features/itinerary/cancel-by";
import type { ActivityCategory } from "@/lib/database.types";
import { BUS, isCar, readBus, readCar } from "./by-road";
import {
  type Around,
  dayNumber,
  type Found,
  findDates,
  findTimes,
  MONTH,
} from "./dates";
import {
  blank,
  findAddress,
  findConfirmation,
  findPhone,
  NOT_A_NAME,
  nameAboveAddress,
  nameFrom,
  tidy,
  titled,
} from "./details";
import { decoded } from "./html";
import { OUTING, readOuting } from "./outing";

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

/** What a stay is called while its letter doesn't say. */
export const NO_NAME = "Place to stay";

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
  /** Until when it can be cancelled for free. The time means nothing alone. */
  cancel_day: string | null;
  cancel_time: string | null;
};

export type Reading = {
  /** Who the confirmation looks to be from: "Amtrak", "OpenTable", "a hotel". */
  source: string;
  plans: ReadPlan[];
};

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

const TOWN = "[A-Z][A-Za-z .'()/&-]*?,\\s?[A-Z]{2}(?![A-Za-z])";
// "New York, NY - Moynihan Train Hall at Penn Station" is one station.
const HALL =
  "[A-Z][A-Za-z .']*?\\b(?:Station|Hall|Terminal|STATION|HALL|TERMINAL)\\b(?! (?:at|AT)\\b)";
const STATION = `(${TOWN})(?:\\s+-\\s+(${HALL}))?`;
const ROUTE = new RegExp(`${STATION}\\s+(?:-|to|TO)\\s+${STATION}`);

/** Where a train goes from and to, each with its town and its hall. */
function routeIn(text: string) {
  const found = ROUTE.exec(text);
  if (!found) return null;
  const [, from, fromHall, to, toHall] = found;
  const start = from.replace(/^(?:TRAIN|.*\b(?:from|FROM|Your|YOUR))\s+/, "");
  return {
    from: { town: titled(start), hall: fromHall && titled(fromHall) },
    to: { town: titled(to), hall: toHall && titled(toHall) },
  };
}

function readTrain(text: string, around: Around): Reading {
  const dates = findDates(text, around);
  const confirmation = findConfirmation(text);
  const numbered = [...text.matchAll(/\btrain\s*#?\s*(\d{1,4})\b/gi)];
  const departures = [...text.matchAll(/\bdeparts?\b/gi)];
  const markers = (numbered.length > 0 ? numbered : departures).map(
    (match) => match.index,
  );
  if (markers.length === 0) markers.push(0);
  const wholeRoute = routeIn(text);
  const isThereAndBack = /\bround[\s-]?trip\b/i.test(text);

  const plans: ReadPlan[] = [];
  windows(text, markers).forEach((part, index) => {
    const isWayBack =
      isThereAndBack && markers.length === 2 && index === 1 && wholeRoute;
    const route =
      routeIn(part) ??
      (isWayBack ? { from: wholeRoute.to, to: wholeRoute.from } : wholeRoute);
    const from = route?.from.town ?? null;
    // "New York (Penn Station), NY" is found on a map as "Penn Station, New
    // York, NY".
    const station = route?.from.hall
      ? `${route.from.hall}, ${from}`
      : (from?.replace(/^(.+?) \((.+?)\), ([A-Z]{2})$/, "$2, $1, $3") ?? null);
    const to = route?.to.town ?? null;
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
  `(?:\\b(${CARRIER_NAMES})(?:\\s+Air\\s?lines)?\\s+(?:flight\\s*)?#?\\s*|\\b((?:${CARRIER_CODES})(?=\\s?\\d)|(?:${CODES_ABROAD})(?=\\d))\\s?|\\bflight\\s*(?:number|no\\.?|#)?\\s*:?\\s*(?:(?:[A-Z][A-Z0-9]|\\d[A-Z])\\s?)?)(\\d{1,4})\\b(?!\\s+of\\b|\\s*[:-]\\s*(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\\b)`,
  "gi",
);
/** "flight on 2 January": two letters before a number that are no airline. */
const NOT_AN_AIRLINE = /^(?:at|by|in|is|of|on|to)$/i;

/** The airline's two letters, also of one not listed: "Flight EX 214". */
const airlineCode = (match: RegExpExecArray): string | null =>
  match[2] ??
  /^flight\b[\s\S]*?\b(?!no\b)([a-z][a-z0-9]|\d[a-z])\s?\d+$/i.exec(
    match[0],
  )?.[1] ??
  null;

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

const HOUR = "\\d{1,2}:\\d{2}(?:\\s?[AaPp]\\.?[Mm]\\b\\.?)?";
// On two lines only with the hours: any two short words can stand so.
const BETWEEN_AIRPORTS = new RegExp(
  `\\b([A-Z]{3})(?:\\s*(?:${HOUR}\\s*)?(?:→|->|>|-|\\bto\\b)|\\s+${HOUR}\\s*\\n)\\s*(?:${HOUR}\\s+)?([A-Z]{3})\\b`,
  "g",
);

function airports(part: string): [string, string] | null {
  const bracketed = [...part.matchAll(/\(([A-Z]{3})\)/g)]
    .map((match) => match[1])
    .filter((code) => !NOT_AN_AIRPORT.has(code));
  if (bracketed.length >= 2 && bracketed[0] !== bracketed[1]) {
    return [bracketed[0], bracketed[1]];
  }
  // "JFK → BTV", or with the hours: "JFK 7:10 AM - BTV 8:32 AM".
  for (const match of part.matchAll(BETWEEN_AIRPORTS)) {
    if (!NOT_AN_AIRPORT.has(match[1]) && !NOT_AN_AIRPORT.has(match[2])) {
      return [match[1], match[2]];
    }
  }
  // "JFK" over "BTV" over "New York, NY".
  const stacked =
    /^([A-Z]{3})\n([A-Z]{3})\n[A-Z][A-Za-z .'-]+, ?[A-Z]{2}$/m.exec(part);
  if (stacked) return [stacked[1], stacked[2]];
  // "BWI 9:20 AM" on one line and "BTV 10:55 AM" on another.
  const beside = [...part.matchAll(new RegExp(`^([A-Z]{3})\\s+${HOUR}`, "gm"))]
    .map((match) => match[1])
    .filter((code) => !NOT_AN_AIRPORT.has(code));
  if (beside.length >= 2 && beside[0] !== beside[1]) {
    return [beside[0], beside[1]];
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
  const all = [...text.matchAll(FLIGHT)].filter((match) => {
    // "as 24 hours" is not Alaska flight 24: a code is written in capitals.
    const code = airlineCode(match);
    return !code || (code === code.toUpperCase() && !NOT_AN_AIRLINE.test(code));
  });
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
  const parts = windows(
    text,
    markers.map((match) => match.index),
    500,
  );
  const onTrip = (day: string | undefined) =>
    day !== undefined && day >= around.from && day <= around.to;
  const count = (days: (string | undefined)[]) => days.filter(onTrip).length;
  // A receipt has its own date on top; the flights then have theirs after.
  const dateComesFirst =
    dates.some((date) => date.end <= first && first - date.end < 120) &&
    count(markers.map(({ index }) => dateJustBefore(dates, index, 500))) >=
      count(parts.map((part) => findDates(part, around)[0]?.value));
  const opening = text.slice(Math.max(first - 300, 0), first);
  // Then the times after the first number are those of the second flight.
  const numbersLast =
    findTimes(parts.at(-1) ?? "").length === 0 &&
    findTimes(opening).length > 1 &&
    airports(opening) !== null;
  const plans: ReadPlan[] = [];
  parts.forEach((after, index) => {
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
      numbersLast ||
      (findTimes(after).length === 0 &&
        findTimes(before).length > 1 &&
        airports(before) !== null);
    const part = numberLast ? before : after;
    const code = airlineCode(marker);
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
        title: ends
          ? `Flight to ${ends[1]}`
          : `${carrier ? `${carrier} flight` : "Flight"} ${number}`,
        category: "travel",
        day,
        start_time: departs?.value ?? null,
        end_time: arrives?.value ?? null,
        location: ends ? `${ends[0]} airport` : null,
        confirmation,
        entry: "Boarding pass",
        notes: [
          `${carrier ?? code ?? "Flight"} ${number}`,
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
      /^([A-Z][^\n:]{2,80})\n[^\n]{0,60}\bhosted by\b/im,
      new RegExp(
        `\\bconfirmed at\\s+(?:the\\s+)?([A-Z][^\\n.,!:]{2,60}?)${end}`,
      ),
      new RegExp(`welcome to\\s+([A-Z][^\\n.,!:]{2,60}?)${end}`, "i"),
      /(?:hotel|property|lodging)(?: name)?\s*:\s*([^\n]{2,60})/i,
      // Expedia and its sister sites print it over their own number.
      /^([A-Z][^\n:]{2,80})\n(?:Expedia|Hotels\.com|Vrbo|Orbitz|Travelocity) itinerary\b/im,
    ]) ??
    nameAboveAddress(text) ??
    nameFrom(text, [
      new RegExp(
        `^((?:[A-Z][A-Za-z'&.-]* +){0,4}(?:${STAY_WORD})(?: +(?:(?:at|of|on|by|in|and|&|the|with|de|du|la|le) +){0,2}[A-Z][A-Za-z'&.-]*){0,4})(?: *\\([^)\\n]{1,30}\\))?$`,
        "m",
      ),
    ]) ??
    NO_NAME;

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

/** Says so, or is a reservation for a number of people at a time. */
export function isTable(text: string): boolean {
  if (
    /\b(table for|party of|your table|dinner reservation|minute grace period)\b/i.test(
      text,
    )
  ) {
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
      /\b((?:[A-Z0-9][\w-]* +){0,4}(?:Lift Ticket|Lift Access|Day Pass|Ski Pass|Day Ticket))\b/,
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
      /\barriv(?:al|e|ing)\b/i.test(text) &&
      /\bdepart(?:ure|ing)?\b/i.test(text) &&
      /\b(rooms?|nights?|guests?|hotel|inn|lodge|resort)\b/i.test(text)
    ) {
      return readStay(text, around);
    }
    if (BUS.test(text)) return readBus(text, around);
    if (isCar(text)) return readCar(text, around);
    if (PASS.test(text)) return readPass(text, around);
    if (isTable(text)) return readTable(text, around, "a restaurant");
    return readOuting(text, around);
  })();
  if (!reading || reading.plans.length === 0) return null;
  const until = findCancelBy(text, around);
  if (!until) return reading;
  return {
    ...reading,
    plans: reading.plans.map((plan) => ({
      ...plan,
      cancel_day: until.day,
      cancel_time: until.time,
    })),
  };
}
