/**
 * Reads the booking that many confirmation emails carry for machines, next
 * to the words meant for people: a schema.org "Reservation", the same one
 * Gmail shows its trip cards from. OpenTable, Google, airlines and hotels
 * write it as a block of JSON or as attributes on the page's own tags.
 *
 * Nothing in it is guessed, so it is worth asking before the reader of the
 * words in read.ts, which stays the way to read every other email.
 */

import type { ActivityCategory } from "@/lib/database.types";
import { blank, tidy } from "./details";
import { attribute, decoded, safeAddress } from "./html";
import { meal, type ReadPlan } from "./read";

/** The longest address a plan can hold. */
const LONGEST = 500;

/** The deepest a booking is looked for, so odd data cannot run away. */
const DEEPEST = 6;

// ── Getting the data out of the email ─────────────────────────────────────

type Thing = { [name: string]: unknown };

const isThing = (value: unknown): value is Thing =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Every object in a block of data that says it is a reservation. */
function reservationsIn(value: unknown, depth = 0): Thing[] {
  if (depth > DEEPEST) return [];
  if (Array.isArray(value)) {
    return value.flatMap((item) => reservationsIn(item, depth + 1));
  }
  if (!isThing(value)) return [];
  if (/Reservation$/.test(typeOf(value))) return [value];
  return Object.values(value).flatMap((item) =>
    reservationsIn(item, depth + 1),
  );
}

/** "http://schema.org/FlightReservation" as "FlightReservation". */
function typeOf(thing: Thing): string {
  const type = Array.isArray(thing["@type"])
    ? thing["@type"][0]
    : thing["@type"];
  return typeof type === "string" ? (type.split(/[/#]/).pop() ?? "") : "";
}

function fromScripts(html: string): Thing[] {
  return [
    ...html.matchAll(
      /<script\b[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script\s*>/gi,
    ),
  ].flatMap((match) => {
    try {
      return reservationsIn(JSON.parse(match[1]));
    } catch {
      return [];
    }
  });
}

const HOLDS_NOTHING = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "source",
  "wbr",
]);

/** The same data written as attributes: itemscope, itemtype and itemprop. */
function fromTags(html: string): Thing[] {
  if (!/\bitemtype\b/i.test(html)) return [];
  const body = html.replace(/<!--[\s\S]*?-->/g, " ");
  const found: Thing[] = [];
  const open: { tag: string; thing: Thing | null }[] = [];
  for (const match of body.matchAll(
    /<(\/?)([a-z][a-z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>/gi,
  )) {
    const tag = match[2].toLowerCase();
    if (match[1]) {
      const at = open.findLastIndex((held) => held.tag === tag);
      if (at >= 0) open.length = at;
      continue;
    }
    const attributes = match[3];
    const inside = open.findLast((held) => held.thing !== null)?.thing ?? null;
    const name = attribute(attributes, "itemprop");
    const thing: Thing | null = /\bitemscope\b/i.test(attributes)
      ? { "@type": attribute(attributes, "itemtype") }
      : null;
    if (thing && !inside) found.push(thing);
    if (name && inside && !(name in inside)) {
      const text = body.slice(match.index + match[0].length);
      inside[name] =
        thing ??
        (attribute(attributes, "content") ||
          attribute(attributes, "href") ||
          decoded(text.slice(0, text.indexOf("<"))).trim());
    }
    if (!HOLDS_NOTHING.has(tag)) open.push({ tag, thing });
  }
  return reservationsIn(found);
}

// ── Reading one thing ─────────────────────────────────────────────────────

/** The first of these names that holds words, or a number. */
function words(thing: unknown, ...names: string[]): string | null {
  if (!isThing(thing)) return null;
  for (const name of names) {
    const value = Array.isArray(thing[name]) ? thing[name][0] : thing[name];
    if (typeof value === "number") return String(value);
    if (typeof value === "string" && value.trim()) {
      return decoded(value).replace(/\s+/g, " ").trim();
    }
  }
  return null;
}

/** The first of these names that holds a thing with details of its own. */
function part(thing: unknown, ...names: string[]): Thing {
  if (!isThing(thing)) return {};
  for (const name of names) {
    const value = Array.isArray(thing[name]) ? thing[name][0] : thing[name];
    if (isThing(value)) return value;
    if (typeof value === "string" && value.trim()) return { name: value };
  }
  return {};
}

type Moment = { day: string; time: string | null };

/**
 * "2027-01-02T19:30:00-05:00" is 7:30 PM on the clock there, which is the
 * one a plan is kept in. A time ending in Z is on another clock, so it is
 * not used.
 */
function moment(value: string | null): Moment | null {
  const match =
    /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(
      value ?? "",
    );
  if (!match || match[3] === "Z") return null;
  if (Number.isNaN(Date.parse(match[1]))) return null;
  return { day: match[1], time: match[2] ?? null };
}

/** An address as one line, whether it came whole or in parts. */
function addressOf(place: Thing): string | null {
  const whole = words(place, "address");
  if (whole) return whole;
  const address = part(place, "address");
  const state = [
    words(address, "addressRegion"),
    words(address, "postalCode")?.replace(/-\d{4}$/, "") ?? null,
  ]
    .filter(Boolean)
    .join(" ");
  const lines = [
    words(address, "streetAddress"),
    words(address, "addressLocality"),
    state,
  ].filter(Boolean);
  return lines.length > 0 ? lines.join(", ") : null;
}

/** An airport by its code, a station by its name. */
const placeName = (place: Thing) =>
  words(place, "iataCode") ?? words(place, "name");

// ── Turning a reservation into a plan ─────────────────────────────────────

type Told = Partial<ReadPlan> & {
  title: string;
  category: ActivityCategory;
  day: string;
};

/** Where a journey ends when that is not the day it began. */
const until = (from: Moment, to: Moment | null) =>
  to && to.day >= from.day
    ? { end_time: to.time, end_day: to.day > from.day ? to.day : null }
    : {};

function journey(
  kind: string,
  trip: Thing,
  from: Thing,
  to: Thing,
  carrier: string | null,
  number: string | null,
  entry: string,
): Told | null {
  const leaves = moment(words(trip, "departureTime"));
  const start = placeName(from);
  const end = placeName(to);
  if (!leaves || !end) return null;
  const code = words(from, "iataCode");
  const line =
    carrier && kind !== "Flight"
      ? `${carrier} ${kind.toLowerCase()}`
      : (carrier ?? kind);
  return {
    title: `${kind} to ${end}`,
    category: "travel",
    day: leaves.day,
    start_time: leaves.time,
    ...until(leaves, moment(words(trip, "arrivalTime"))),
    location: code ? `${code} airport` : start,
    entry,
    notes: [number && `${line} ${number}`, start && `${start} to ${end}`]
      .filter(Boolean)
      .join(" · "),
  };
}

function told(reservation: Thing): Told | null {
  const about = part(reservation, "reservationFor");
  const name = words(about, "name");
  const carrier = words(
    part(about, "airline", "seller", "provider", "trainCompany", "busCompany"),
    "name",
  );
  switch (typeOf(reservation)) {
    case "FoodEstablishmentReservation": {
      const start = moment(words(reservation, "startTime"));
      const size = words(reservation, "partySize");
      if (!start || !name) return null;
      return {
        title: `${meal(start.time)} at ${name}`,
        category: "food",
        day: start.day,
        start_time: start.time,
        location: addressOf(about),
        notes: size && /^\d{1,2}$/.test(size) ? `Table for ${size}` : null,
      };
    }
    case "LodgingReservation": {
      const comes = moment(
        words(reservation, "checkinTime", "checkinDate", "checkInTime"),
      );
      const goes = moment(
        words(reservation, "checkoutTime", "checkoutDate", "checkOutTime"),
      );
      if (!comes || !name) return null;
      return {
        title: name,
        category: "lodging",
        day: comes.day,
        start_time: comes.time,
        ...until(comes, goes),
        location: addressOf(about),
      };
    }
    case "FlightReservation":
      return journey(
        "Flight",
        about,
        part(about, "departureAirport"),
        part(about, "arrivalAirport"),
        carrier,
        /\d{1,4}$/.exec(words(about, "flightNumber") ?? "")?.[0] ?? null,
        "Boarding pass",
      );
    case "TrainReservation":
      return journey(
        "Train",
        about,
        part(about, "departureStation"),
        part(about, "arrivalStation"),
        carrier,
        words(about, "trainNumber"),
        /amtrak/i.test(carrier ?? "") ? "Amtrak eTicket" : "Train ticket",
      );
    case "BusReservation":
      return journey(
        "Bus",
        about,
        part(about, "departureBusStop"),
        part(about, "arrivalBusStop"),
        carrier,
        words(about, "busNumber"),
        "Bus ticket",
      );
    case "EventReservation": {
      const start = moment(words(about, "startDate"));
      const where = part(about, "location");
      if (!start || !name) return null;
      return {
        title: name,
        category: "activity",
        day: start.day,
        start_time: start.time,
        ...until(start, moment(words(about, "endDate"))),
        location:
          [words(where, "name"), addressOf(where)].filter(Boolean).join(", ") ||
          null,
        entry: "Ticket",
      };
    }
    default:
      return null;
  }
}

/** The link that opens the booking. The one that cancels it is never used. */
function linkOf(reservation: Thing): string | null {
  for (const name of ["url", "modifyReservationUrl", "checkinUrl"]) {
    const address = safeAddress(words(reservation, name) ?? "", LONGEST);
    if (address && !/cancel/i.test(address)) return address;
  }
  return null;
}

const numberOf = (reservation: Thing) =>
  words(reservation, "reservationNumber", "reservationId");

export type Marked = {
  plans: ReadPlan[];
  /** The numbers of bookings the email says are cancelled. */
  cancelled: string[];
};

/**
 * The bookings an email's HTML states for machines, or null when it states
 * none that can be used, and the words have to be read instead.
 */
export function markedBookings(html: string): Marked | null {
  const scripts = fromScripts(html);
  const reservations = scripts.length > 0 ? scripts : fromTags(html);
  const plans: ReadPlan[] = [];
  const cancelled: string[] = [];
  let gone = false;
  for (const reservation of reservations) {
    if (/cancel/i.test(words(reservation, "reservationStatus") ?? "")) {
      gone = true;
      const number = numberOf(reservation);
      if (number) cancelled.push(number);
      continue;
    }
    const plan = told(reservation);
    if (!plan) continue;
    plans.push(
      tidy({
        ...blank,
        confirmation: numberOf(reservation),
        phone: words(part(reservation, "reservationFor"), "telephone"),
        url: linkOf(reservation),
        ...plan,
      }),
    );
  }
  return plans.length > 0 || gone ? { plans, cancelled } : null;
}
