import { guessActivityCategory } from "@/features/itinerary/quick-add";
import type { ActivityCategory } from "@/lib/database.types";
import { type Around, type Found, findDates, findTimes } from "./dates";
import {
  blank,
  findAddress,
  findConfirmation,
  findLink,
  findPhone,
  STATE,
  tidy,
} from "./details";
import type { Reading } from "./read";

/**
 * Tours, shows, lessons, a massage: every booking that is no journey, stay
 * or table. What sellers write around one differs, so its name is the hard
 * part: it is in the subject, or on a line of its own above the date.
 */

/** Words that make it an outing, however many people are going. */
export const OUTING =
  /\b(rides?|tours?|lessons?|class(es)?|rentals?|tickets?|spa|massage|tubing|skating|skiing|snowshoe\w*|hikes?|show|concert)\b/i;

/** What to have in hand at the door when the email is about tickets. */
export const TICKET = "Ticket";
const HAS_TICKETS =
  /\b(?:(?:mobile|your|got|print) (?:e-?)?tickets|e-?tickets?|\d+ (?:adult |child |mobile )?tickets?|general admission)\b/i;

// ── What it is called ─────────────────────────────────────────────────────

const A_BOOKING =
  "(?:bookings?|reservations?|orders?|appointments?|purchase|(?:e-?)?tickets?|itinerary|receipt)";

/**
 * "Your Tickets for First Night" as "First Night". Null when nothing is left
 * but the word for a booking, or who sold it.
 */
function nameInSubject(line: string, sender: string): string | null {
  const name = line
    .replace(/^((re|fwd?):\s*)+/i, "")
    .replace(/^you're (?:in|going|all set)\b\W*/i, "")
    .replace(/^your\s+/i, "")
    .replace(
      new RegExp(
        `^${A_BOOKING}(?:\\s+(?:is\\s+)?confirm(?:ed|ation))?\\s*(?:#\\S+\\s*)?(?:\\bfor\\b|\\bto\\b|:|\\s-)\\s*`,
        "i",
      ),
      "",
    )
    .replace(/\s*[-:|]?\s*(is\s+)?(confirmed|confirmation)\b.*$/i, "")
    .replace(new RegExp(`\\s+${A_BOOKING}$`, "i"), "")
    .replace(/\s*\((?=[^)]*\d)[A-Z0-9-]+\)$/, "")
    .trim();
  // "Appointment", "Booking #214450987", "W48213377".
  const saysNothing = new RegExp(
    `^(?:${A_BOOKING}|event|details)?\\s*(?:#?\\s*[A-Z0-9-]*\\d[A-Z0-9-]*)?$`,
    "i",
  ).test(name);
  const isSeller = sender.toLowerCase().includes(name.toLowerCase());
  return saysNothing || isSeller ? null : name;
}

/** A greeting, good news, a label or the small print. */
const NOT_THE_NAME =
  /:|@|\b(?:confirm\w*|reserv\w*|bookings?|booked|thanks?|thank you|hello|hi|dear|your?|you're|we|order|reference|number|adults?|child(?:ren)?|guests?|riders|participants|party|phone|meeting point|operated by|hosted by|total|cancel\w*|cancellation|section|seats?|admission)\b/i;

/** Headings side by side over what they head: "DATE DOORS". */
const HEADINGS =
  /^(?:(?:date|day|time|doors|venue|event|section|row|seat|gate)s?\s*)+$/i;

/** The line that names it: one that says what it is, or the last above the date. */
function nameInLines(
  lines: string[],
  dateLine: number,
  around: Around,
): string | null {
  const isName = (line: string) =>
    line.length <= 80 &&
    /^(?:[A-Z]|\d+[- ](?:hour|day|minute)\b)/i.test(line) &&
    line.includes(" ") &&
    !NOT_THE_NAME.test(line) &&
    !HEADINGS.test(line) &&
    findDates(line, around).length === 0 &&
    findTimes(line).length === 0 &&
    findPlace(line) === null;
  const names = lines.slice(0, dateLine + 6).filter(isName);
  const found =
    names.find((line) => OUTING.test(line)) ??
    lines.slice(Math.max(dateLine - 4, 0), dateLine).findLast(isName) ??
    null;
  // "Deep Tissue Massage, 60 minutes" is a massage.
  return (
    found?.replace(/[\s,(-]*\d+\s*(?:minutes?|mins?|hours?)\)?$/i, "") ?? null
  );
}

// ── Where and when ────────────────────────────────────────────────────────

const VENUE = new RegExp(
  `^(?:[^\\n,:]{3,60}, )?[A-Z][A-Za-z .'-]{1,40}, ${STATE}(?: \\d{5})?$`,
  "m",
);

/** A street address, or a hall with the town it is in. */
const findPlace = (text: string) =>
  findAddress(text) ?? VENUE.exec(text)?.[0] ?? null;

/** "7 PM to 9 PM": the time that ends it, when it is on the same day. */
function endOf(text: string, start: Found<string>, times: Found<string>[]) {
  const next = times.find((time) => time.index >= start.end);
  const isRange =
    next !== undefined &&
    /^\s*(?:-|to|until|till)\s*$/i.test(text.slice(start.end, next.index));
  return isRange && next.value > start.value ? next.value : null;
}

function categoryOf(title: string): ActivityCategory {
  const guess = guessActivityCategory(title);
  // A "Factory Tour and Tasting" is a tour, whatever is tasted on it.
  return guess !== "travel" && OUTING.test(title) ? "activity" : guess;
}

export function readOuting(text: string, around: Around): Reading | null {
  const date = findDates(text, around)[0];
  const times = findTimes(text);
  const time =
    (date && times.find((found) => found.index >= date.index)) ?? times[0];
  const confirmation = findConfirmation(text);
  if (!date && !time && !confirmation) return null;

  const lines = text.split("\n");
  // An email starts with who sent it and its subject, a paste may not.
  const at = lines.findIndex((line) => /^subject:/i.test(line));
  const sender = lines.slice(0, Math.max(at, 0)).join(" ");
  const first = lines[Math.max(at, 0)].replace(/^subject:\s*/i, "");
  const dateLine = date
    ? text.slice(0, date.index).split("\n").length - 1
    : lines.length;
  const title =
    nameInSubject(first, sender) ??
    nameInLines(lines.slice(at + 1), dateLine - at - 1, around) ??
    (sender || "Booking");
  return {
    source: "a booking",
    plans: [
      tidy({
        ...blank,
        title: title[0].toUpperCase() + title.slice(1),
        category: categoryOf(title),
        day: date?.value ?? null,
        start_time: time?.value ?? null,
        end_time: time ? endOf(text, time, times) : null,
        location: findPlace(text),
        confirmation,
        phone: findPhone(text),
        url: findLink(text),
        entry: HAS_TICKETS.test(text) ? TICKET : null,
      }),
    ],
  };
}
