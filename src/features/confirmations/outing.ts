import { guessActivityCategory } from "@/features/itinerary/quick-add";
import type { ActivityCategory } from "@/lib/database.types";
import { type Around, type Found, findDates, findTimes } from "./dates";
import {
  blank,
  findAddress,
  findConfirmation,
  findLink,
  findPhone,
  NOT_A_NAME,
  STATE,
  tidy,
} from "./details";
import type { Reading } from "./read";
import { asName, nameAfter, whosePlace } from "./whose-place";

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

/** "Spa" or "Class": what kind it is, which the lines below say better. */
const ONLY_A_KIND =
  /^(?:(?:spa|massage|facial|treatment|tour|ride|lesson|class|rental|show|concert|activity|event|experience|visit|session)(?:e?s)?\s*)+$/i;

/** "You're booked!", "Thank you for booking with us". */
const GREETING =
  /^(?:thanks?\b|you're\b|you are\b|hi\b|hello\b|dear\b|hey\b|we\b|welcome\b|good news|great news|congrat)/i;

const isIn = (part: string, whole: string) =>
  whole.toLowerCase().includes(part.toLowerCase());

/**
 * "Your Tickets for First Night" as "First Night". Null when nothing is left
 * but the word for a booking, or whose place it is.
 */
function nameInSubject(line: string, sender: string): string | null {
  const name = line
    .replace(/^((re|fwd?):\s*)+/i, "")
    .replace(/^you're (?:in|going(?: to)?|all set)\b\W*/i, "")
    .replace(/^your\s+/i, "")
    .replace(
      new RegExp(
        `^${A_BOOKING}(?:\\s+(?:is\\s+)?confirm(?:ed|ation))?\\s*(?:#\\S+\\s*)?(?:\\bfor\\b|\\bto\\b|:|\\s-)\\s*`,
        "i",
      ),
      "",
    )
    .replace(
      /\s*[-:|]?\s*((is|has been|request)\s+)*(confirmed|confirmation|accepted|received|booked|reserved|scheduled)\b.*$/i,
      "",
    )
    .replace(new RegExp(`\\s+${A_BOOKING}$`, "i"), "")
    .replace(/\s*\((?=[^)]*\d)[A-Z0-9-]+\)$/, "")
    .replace(/[\s!.,]+$/, "")
    .trim();
  // "Appointment", "Booking #214450987", "W48213377".
  const saysNothing = new RegExp(
    `^(?:${A_BOOKING}|event|details)?\\s*(?:#?\\s*[A-Z0-9-]*\\d[A-Z0-9-]*)?$`,
    "i",
  ).test(name);
  // "Example Thai - your table is ready" is a sentence about it.
  const isSentence = GREETING.test(name) || /\b(?:your?|we|our)\b/i.test(name);
  const isWhose = isIn(name, sender) && !ONLY_A_KIND.test(name);
  return saysNothing || isSentence || isWhose ? null : name;
}

/** A greeting, good news, a label or the small print. */
const NOT_THE_NAME =
  /:|@|\b(?:confirm\w*|reserv\w*|bookings?|booked|itinerary|thanks?|thank you|hello|hi|hey|dear|your?|you're|we|order|reference|number|(?:adults?|child(?:ren)?)(?! [\w ]*(?:lesson|class|tour))|guests?|riders|participants|party|phone|meeting point|operated by|hosted by|total|cancel\w*|cancellation|section|seats?|admission)\b/i;

/** Headings side by side over what they head: "DATE DOORS". */
const HEADINGS =
  /^(?:(?:date|day|time|doors|venue|event|section|row|seat|gate)s?\s*)+$/i;

/** "Service: Swedish Massage", and not "Tour: 60118842". */
const LABELLED =
  /^(?:service|treatment|activity|experience|class|tour|event|what|item)s?(?: name)?\s*:\s*(\D[^\n]{2,80})$/im;

/** "You're booked for Gentle Flow", "to have you join us for Pasta Class". */
const TOLD = nameAfter(
  "(?:join(?:ing)? us|booked|confirmed|registered|signed up) for(?: an?| our| your)?",
);

function toldIn(text: string, around: Around): string | null {
  const names = [...text.matchAll(TOLD)].map(([, name]) => name);
  // "You're booked for Saturday" says when.
  return (
    names.find(
      (name) => !NOT_A_NAME.test(name) && !findDates(name, around).length,
    ) ?? null
  );
}

/** The line that names it: one that says what it is, or the last above the date. */
function nameInLines(
  lines: string[],
  dateLine: number,
  around: Around,
  sender: string,
): string | null {
  const isName = (line: string) =>
    !isIn(line, sender) &&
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
    LABELLED.exec(lines.join("\n"))?.[1] ??
    toldIn(lines.join("\n"), around) ??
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

/** "Your 60 minute massage", "booking a sleigh ride": said in passing. */
const IN_PASSING =
  /\b(?:your|an?|the|our)\s+(?:\d+[- ]min\w*\s+)?((?:[\p{L}'-]+ ){0,2}?(?:massage|facial|rides?|tours?|lessons?|class|rental|concert|tasting|workshop))\b/iu;

/**
 * "Class at Example Studio", or only "Example Day Spa" for a spa and for an
 * "Appointment at Example Day Spa".
 */
function named(title: string | null, place: string): string {
  const at = place ? ` at ${place.toLowerCase()}` : "";
  const what =
    at && title?.toLowerCase().endsWith(at)
      ? title
          .slice(0, -at.length)
          .replace(new RegExp(`\\b${A_BOOKING}$`, "i"), "")
          .trim()
      : title;
  if (!what || isIn(what, place)) return place || what || "Booking";
  if (what !== title) return `${what} at ${place}`;
  return ONLY_A_KIND.test(what) && place ? `${what} at ${place}` : what;
}

/**
 * "Example Day Spa, 18 Maple Street": whose place it is stands with where it
 * is, unless the plan is called that already.
 */
function placeOf(text: string, place: string | null, title: string) {
  const address = findPlace(text);
  if (!place || isIn(place, title)) return address;
  if (!address) return place;
  return /^\d/.test(address) ? `${place}, ${address}` : address;
}

/**
 * "Winter Show" over "Example Hall" over the date: two names, and nothing in
 * the text to say which is which. The upper one is mostly what it is, and the
 * other one isn't lost, but where it is.
 */
function besideIt(
  what: string | null,
  lines: string[],
  dateLine: number,
  around: Around,
): { what: string | null; place: string | null } {
  const above = lines.slice(Math.max(dateLine - 3, 0), dateLine);
  const others = above.filter(
    (line) =>
      what && !isIn(what, line) && !OUTING.test(line) && asName(line, around),
  );
  if (!what || others.length !== 1) return { what, place: null };
  const other = asName(others[0], around);
  const isUpper = above.indexOf(others[0]) === above.indexOf(what) - 1;
  return isUpper && !OUTING.test(what)
    ? { what: other, place: what }
    : { what, place: other };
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
  const known = whosePlace(text, around);
  const theirs = [sender, known].filter(Boolean).join("\n");
  const subject = nameInSubject(first, theirs) ?? toldIn(first, around);
  const kind = subject && ONLY_A_KIND.test(subject) ? subject : null;
  const line = nameInLines(
    lines.slice(at + 1),
    dateLine - at - 1,
    around,
    theirs,
  );
  const said =
    (kind ? null : subject) ??
    // Beside "Spa" a line has to say more than who it is for.
    (kind && line && !OUTING.test(line) ? null : line) ??
    kind ??
    (known ? (IN_PASSING.exec(text)?.[1] ?? null) : null);
  const { what, place } = known
    ? { what: said, place: known }
    : besideIt(said, lines, dateLine, around);
  const title = named(what, place ?? sender);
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
        location: placeOf(text, place, title),
        confirmation,
        phone: findPhone(text),
        url: findLink(text),
        entry: HAS_TICKETS.test(text) ? TICKET : null,
      }),
    ],
  };
}
