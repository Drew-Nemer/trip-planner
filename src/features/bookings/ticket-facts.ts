import type { Now } from "@/components/use-now";
import { stayName } from "@/features/itinerary/days";
import { partOfDay } from "@/features/itinerary/loose-time";
import type { Activity } from "@/lib/database.types";
import {
  addDays,
  formatShortDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { hasBegun } from "./bookings";

/** What a ticket says about a booking, read from the plan it is part of. */

/** The name on the ticket: a stay goes by its own, without the "Check in at". */
export function bookingName(plan: Pick<Activity, "title" | "category">) {
  if (plan.category !== "lodging") return plan.title;
  const name = stayName(plan.title);
  // "Check in at the lodge" leaves "lodge", which now starts the line.
  return name === plan.title ? name : name[0].toUpperCase() + name.slice(1);
}

const weekday = (day: string) => formatWeekday(day).slice(0, 3);

/**
 * "Table for 2", "3 adults": the words that say how many it is for. "Booked
 * for 2 nights" and "reservation for 7:30" say how long and when.
 */
const FOR_HOW_MANY =
  /\b(?:(?:table|party|reservation|seats|tickets|booked) (?:for|of) (\d{1,2})(?!\d|[:.]\d|(?: |-)?(?:am|pm|nights?|days?|hours?|minutes?|o[’']clock)\b)(?: (?:people|guests|adults|persons))?|(\d{1,2}) (?:people|guests|adults|tickets))\b/i;

/** How many it is for, where the note says so: "Table for 2", "3 adults". */
export function partySize(notes: string | null): number | null {
  const [, after, before] = FOR_HOW_MANY.exec(notes ?? "") ?? [];
  const size = Number(after ?? before);
  return size > 0 ? size : null;
}

/** A line without how many it is for, where it begins with that. */
export function withoutSize(line: string): string {
  const said = FOR_HOW_MANY.exec(line);
  if (said?.index !== 0) return line;
  const rest = line.slice(said[0].length).replace(/^[\s,;:.·-]+/, "");
  return rest && capital(rest);
}

/** The last day of a journey: the next one when it runs through the night. */
function arrivalDay({ day, end_day, start_time, end_time }: Activity): string {
  if (end_day && end_day > day) return end_day;
  return start_time && end_time && end_time < start_time
    ? addDays(day, 1)
    : day;
}

/** "4:55 to 8:08 PM": what both ends share is said once. */
function fromTo(start: string, end: string): string {
  const [from, to] = [formatTime(start), formatTime(end)];
  return from.slice(-2) === to.slice(-2)
    ? `${from.slice(0, -3)} to ${to}`
    : `${from} to ${to}`;
}

/**
 * When it is, in the few words a ticket leads with: "8:10 AM", "7 PM for 2",
 * "3 PM to Tue, 11 AM", and "Until Tue, 11 AM" once a stay has begun. Without
 * an hour it is the part of the day, and null when that isn't known either.
 */
export function ticketLine(plan: Activity, now: Now | null): string | null {
  const { start_time: start, end_time: end, end_day: endDay } = plan;
  if (plan.category === "lodging" || (endDay && endDay > plan.day)) {
    const until =
      endDay &&
      [endDay === now?.today ? null : weekday(endDay), end && formatTime(end)]
        .filter(Boolean)
        .join(", ");
    if (until && (!start || hasBegun(plan, now))) return `Until ${until}`;
    if (!start) return null;
    return until ? `${formatTime(start)} to ${until}` : formatTime(start);
  }
  const size = partySize(plan.notes);
  if (!start) {
    const part = partOfDay(plan);
    if (!size) return part;
    return part ? `${part}, for ${size}` : `For ${size}`;
  }
  if (plan.category === "travel" && end) {
    const last = arrivalDay(plan);
    return last > plan.day
      ? `${formatTime(start)} to ${weekday(last)}, ${formatTime(end)}`
      : fromTo(start, end);
  }
  return `${formatTime(start)}${size ? ` for ${size}` : ""}`;
}

/** One end of a journey: "8:10 AM", and where that is or what happens. */
export type JourneyEnd = { at: string; label: string };

/**
 * Leaving and arriving, for a journey with both times. Where it runs from and
 * to is only said when the title or the note does: "JFK to BTV".
 */
export function journeyEnds(plan: Activity): [JourneyEnd, JourneyEnd] | null {
  const { start_time: start, end_time: end } = plan;
  if (plan.category !== "travel" || !start || !end) return null;
  const [, from, to] =
    /\bfrom (\S.*?) to (\S.*)$/i.exec(plan.title) ??
    /(?:· |^(?=[A-Z]{3} to [A-Z]{3}\b))([^·\n]{2,30}?) to ([^·\n]{2,30})$/m.exec(
      plan.notes ?? "",
    ) ??
    [];
  const last = arrivalDay(plan);
  const on = last > plan.day ? `, ${weekday(last)}` : "";
  return [
    { at: formatTime(start), label: from ?? "Leaves" },
    { at: formatTime(end), label: `${to ?? "Arrives"}${on}` },
  ];
}

/** "Today", "Tonight", "Tomorrow", or "Sat, Jun 12". */
function dayWord(day: string, time: string | null, today: string | null) {
  if (day === today) return time && time >= "18:00" ? "Tonight" : "Today";
  if (today && day === addDays(today, 1)) return "Tomorrow";
  return formatShortDay(day);
}

/**
 * The moment it is next needed, for an opened ticket, and for how many:
 * "Tonight, 10:15 PM, for 2". Without an hour it is the part of the day.
 */
export function momentLine(plan: Activity, now: Now | null): string {
  const today = now?.today ?? null;
  const size = partySize(plan.notes);
  const at = (day: string, time: string | null, rest: (string | null)[]) =>
    [dayWord(day, time, today), time && formatTime(time), ...rest]
      .filter(Boolean)
      .join(", ");
  const forSize = size ? `for ${size}` : null;
  if (plan.category !== "lodging") {
    const part = partOfDay(plan)?.toLowerCase() ?? null;
    return at(plan.day, plan.start_time, [part, forSize]);
  }
  const lower = (text: string) => text.replace(/^To/, "to");
  return hasBegun(plan, now) && plan.end_day
    ? `Check out ${lower(at(plan.end_day, plan.end_time, []))}`
    : `Check in ${lower(at(plan.day, plan.start_time, [forSize]))}`;
}

/** The street and the town. What the post needs is not for the way there. */
const withoutZip = (place: string) =>
  place.replace(
    /(,[^,]*), [A-Z]{2} \d{5}(?:-\d{4})?(?:, (?:USA|United States))?$/,
    "$1",
  );

/**
 * Where it is and when it ends, under that moment: "1200 Front Street, until
 * Tue, 11 AM", "King Street Station, arrives 8:08 PM".
 */
export function placeLine(plan: Activity, now: Now | null): string | null {
  const { day, category, end_time: end } = plan;
  const travel = category === "travel";
  const last = travel ? arrivalDay(plan) : (plan.end_day ?? day);
  const ends = [last > day ? weekday(last) : null, end && formatTime(end)]
    .filter(Boolean)
    .join(", ");
  // A stay that has begun leads with its check-out already.
  const said = category === "lodging" && hasBegun(plan, now);
  const line = [
    plan.location && withoutZip(plan.location.trim()),
    ends && !said && `${travel ? "arrives" : "until"} ${ends}`,
  ]
    .filter(Boolean)
    .join(", ");
  return line ? capital(line) : null;
}

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/**
 * What the note says about the ticket itself: "Coach 5", "Seats 12A and 12B",
 * "Amtrak train 290". Pasted confirmations put these in the note, and so do
 * people. Anything else in it stays in the note.
 */
export function ticketDetails(notes: string | null): string[] {
  if (!notes) return [];
  const found: string[] = [];
  const add = (text: string | undefined) => {
    if (text) found.push(capital(text.trim()));
  };
  add(
    /(?:\b[A-Z][a-z]+ )?\b(?:train|flight|bus|ferry) (?=[A-Z0-9]*\d)[A-Z0-9]{1,7}\b/.exec(
      notes,
    )?.[0],
  );
  add(/\b(?:coach|car|carriage) \d{1,3}\b/i.exec(notes)?.[0]);
  add(/\bplatform \w{1,3}\b/i.exec(notes)?.[0]);
  add(
    /\b(?:seats?|row) \d{1,3}[A-Z]?(?:(?:,? and |, ?| ?& ?|-| to )\d{1,3}[A-Z]?)*\b/i.exec(
      notes,
    )?.[0],
  );
  add(/\brooms? \d{1,5}\b/i.exec(notes)?.[0]);
  return found;
}

/**
 * The one detail of the ticket that is worth a glance in the list: the seats,
 * else the room, else the coach. The rest is on the opened ticket.
 */
export function seatLine(notes: string | null): string | null {
  const details = ticketDetails(notes);
  const found = [/^(?:seats?|row) /i, /^rooms? /i, /^(?:coach|car) /i]
    .map((kind) => details.find((detail) => kind.test(detail)))
    .find(Boolean);
  return found?.replace(/,? and /g, ", ") ?? null;
}

/**
 * A journey's title in two parts, so that a large ticket can lead with where
 * it goes: "Flight to " and "Seattle". The picture beside it says the rest.
 */
export function whereTo(
  plan: Pick<Activity, "title" | "category">,
): [string, string] | null {
  const [, before, place] =
    (plan.category === "travel" &&
      /^((?:flight|train|bus|shuttle|ferry|drive|ride|taxi) to )(\S.*)$/i.exec(
        plan.title.trim(),
      )) ||
    [];
  return place ? [before, capital(place)] : null;
}

/**
 * A booking number in groups that are easy to read aloud: "HTL20931" is
 * "HTL 20931", and "K3XQ9Z" is "K3X Q9Z". A number written with spaces or
 * dashes keeps its own groups.
 */
export function numberGroups(code: string): string[] {
  const text = code.trim();
  if (/[\s-]/.test(text)) return text.split(/\s+/);
  const [, letters, digits] = /^([A-Za-z]{2,4})(\d+)$/.exec(text) ?? [];
  return letters && text.length > 5
    ? [letters, ...chunks(digits)]
    : chunks(text);
}

/** Threes, with fours at the end so that nothing is left on its own. */
function chunks(text: string): string[] {
  if (text.length <= 5) return [text];
  const fours = text.length % 3;
  const threes = Math.floor(text.length / 3) - fours;
  const sizes = [...Array(threes).fill(3), ...Array(fours).fill(4)];
  let at = 0;
  return sizes.map((size) => {
    at += size;
    return text.slice(at - size, at);
  });
}

/**
 * A booking number short enough to read off the end of a ticket, a line for
 * each group. Null for a longer one, which needs the ticket opened.
 */
export function stubLines(code: string | null): string[] | null {
  if (!code?.trim()) return null;
  const groups = numberGroups(code);
  return groups.length <= 3 && groups.every(({ length }) => length <= 6)
    ? groups
    : null;
}
