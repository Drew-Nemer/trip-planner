import { stayName } from "@/features/itinerary/days";
import type { Activity } from "@/lib/database.types";
import { formatShortDay, formatTime, formatWeekday } from "@/lib/dates";

/** What a ticket says about a booking, read from the plan it is part of. */

/** The name on the ticket: a stay goes by its own, without the "Check in at". */
export function bookingName(plan: Pick<Activity, "title" | "category">) {
  return plan.category === "lodging" ? stayName(plan.title) : plan.title;
}

/** One end of a booking: when, and what happens then. */
export type TicketTime = {
  /** "3 PM", or the day where no time is known. */
  at: string;
  /** "Check-in", "Fri, Jan 1". Left out where the time says it all. */
  label?: string;
};

/**
 * The one or two times a ticket leads with. A journey leaves and arrives, a
 * stay has its check-in and check-out, and anything else just starts.
 */
export function ticketTimes(plan: Activity): TicketTime[] {
  const { day, start_time: start, end_time: end, end_day: endDay } = plan;
  if (plan.category === "lodging") {
    const moment = (label: string, on: string, time: string | null) => ({
      at: time ? formatTime(time) : formatShortDay(on),
      label: time ? `${label}, ${formatWeekday(on).slice(0, 3)}` : label,
    });
    return [
      moment("Check-in", day, start),
      ...(endDay ? [moment("Check-out", endDay, end)] : []),
    ];
  }
  if (!start) return [];
  if (plan.category === "travel" && end) {
    const later = endDay && endDay > day ? endDay : null;
    return [
      { at: formatTime(start), label: "Departs" },
      {
        at: formatTime(end),
        label: later
          ? `Arrives, ${formatWeekday(later).slice(0, 3)}`
          : "Arrives",
      },
    ];
  }
  return [{ at: formatTime(start) }];
}

const capital = (text: string) => text[0].toUpperCase() + text.slice(1);

/**
 * What the note says about the ticket itself: "Table for 2", "Coach 5",
 * "Seats 12A and 12B", "Amtrak train 290". Pasted confirmations put these in
 * the note, and so do people. Anything else in it stays in the note.
 */
export function ticketDetails(notes: string | null): string[] {
  if (!notes) return [];
  const found: string[] = [];
  const add = (text: string | undefined) => {
    if (text) found.push(capital(text.trim()));
  };
  add(/\b(?:table|party|reservation) (?:for|of) \d{1,2}\b/i.exec(notes)?.[0]);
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

/** "Fri, Jan 1", or "Fri, Jan 1 to Sun, Jan 3" for something that lasts. */
export function bookingDays(plan: Pick<Activity, "day" | "end_day">): string {
  return plan.end_day && plan.end_day > plan.day
    ? `${formatShortDay(plan.day)} to ${formatShortDay(plan.end_day)}`
    : formatShortDay(plan.day);
}
