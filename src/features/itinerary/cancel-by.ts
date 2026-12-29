/**
 * Until when a booking can still be cancelled for free, in one line that gets
 * more pressing as the moment comes closer.
 *
 * Adapted from trip-planner-public (github.com/sherifrezkalla/trip-planner-public,
 * MIT, Copyright (c) 2026 Trip Planner contributors): the three levels and
 * their limits of a day and three days, from `cancellationRisk` in
 * `lib/reservations.ts`. See THIRD_PARTY_NOTICES.md. Finding the moment in a
 * pasted confirmation is Tripkit's own.
 */
import {
  type Around,
  findDates,
  findTimes,
} from "@/features/confirmations/dates";
import type { Stamp } from "@/lib/clock";
import type { ActivityStatus } from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";

/** The last free moment. Many bookings give a day and no hour. */
export type CancelMoment = { day: string; time: string | null };

export type CancelBy = {
  /** "today": a day or less is left. "soon": three days or less. */
  level: "today" | "soon" | "later";
  /** "Free to cancel until Tue, Dec 29, 4 PM" */
  text: string;
};

const HOUR = 60;
const DAY = 24 * HOUR;

/** Wall-clock minutes, so that no time zone can shift them. */
function minutesAt(day: string, clock: string): number {
  return Date.parse(`${day}T${clock.slice(0, 5)}:00Z`) / 60_000;
}

/** "Free to cancel until Tue, Dec 29, 4 PM" */
export const freeUntil = ({ day, time }: CancelMoment): string =>
  `Free to cancel until ${formatShortDay(day)}${time ? `, ${formatTime(time)}` : ""}`;

/**
 * What to say about cancelling a booking, or null when it has no such moment,
 * when the moment is past, or when the plan is skipped, done or only a maybe.
 *
 * A day without an hour is warned about from its start, because "until
 * December 29" may mean the 28th was the last chance.
 */
export function cancelBy(
  status: ActivityStatus,
  until: CancelMoment | null,
  now: Stamp,
): CancelBy | null {
  if (!until || (status !== "booked" && status !== "planned")) return null;
  const today = now.slice(0, 10);
  const { day, time } = until;
  const left =
    minutesAt(day, time ?? "00:00") - minutesAt(today, now.slice(11));
  if (time ? left <= 0 : day < today) return null;

  if (left > DAY) {
    return { level: left > 3 * DAY ? "later" : "soon", text: freeUntil(until) };
  }
  if (!time) {
    return {
      level: "today",
      text:
        day === today
          ? "Free to cancel until today"
          : "Free to cancel until tomorrow",
    };
  }
  if (left < HOUR) {
    return { level: "today", text: "Free to cancel for less than an hour" };
  }
  // Rounded down: better an hour early than a charge.
  const hours = Math.floor(left / HOUR);
  return {
    level: "today",
    text: `Free to cancel for ${hours} more ${hours === 1 ? "hour" : "hours"}`,
  };
}

/** What a confirmation says before it gives the moment. */
const FREE = [
  /\bfree(?:\s+of\s+charge)?\s+cancell?ation\b[^.\n]{0,20}?\b(?:until|till|before|by|up to|through)\b/gi,
  /\bcancell?ation\s+is\s+free\b[^.\n]{0,20}?\b(?:until|till|before|by|through)\b/gi,
  /\bcancel(?:led)?\s+(?:for\s+free|free(?:\s+of\s+charge)?|at no (?:cost|charge)|without (?:a |any )?(?:charge|fee|penalty))\b[^.\n]{0,20}?\b(?:until|till|before|by|through)\b/gi,
  /\b(?:fully|100%)\s+refundable\b[^.\n]{0,20}?\b(?:until|till|before|by|through)\b/gi,
];
/** "Cancel by 4 PM on Dec 29 for a full refund": the good news comes after. */
const REFUND =
  /\bcancel(?:led)?\s+(?:by|before|until)\b([^\n]{4,70}?)\b(?:for|to (?:get|receive)|and (?:get|receive))\s+a\s+full\s+refund\b/gi;

/**
 * The free-to-cancel moment in a confirmation's text. Only a sentence that
 * says it is free, and that gives a date, counts: "48 hours prior to arrival"
 * and "cancel by" with a fee are left for the person to read.
 */
export function findCancelBy(
  text: string,
  around: Around,
): CancelMoment | null {
  const spans = [
    ...FREE.flatMap((pattern) =>
      [...text.matchAll(pattern)].map((match) => {
        const from = match.index + match[0].length;
        return text.slice(from, from + 60);
      }),
    ),
    ...[...text.matchAll(REFUND)].map((match) => match[1]),
  ];
  for (const span of spans) {
    const [date] = findDates(span, around);
    // The date has to follow at once, or it belongs to something else.
    if (!date || date.index > 30) continue;
    const time = findTimes(span).find(
      ({ index, end }) =>
        (index >= date.end && index - date.end <= 12) ||
        (end <= date.index && date.index - end <= 12),
    );
    return { day: date.value, time: time?.value ?? null };
  }
  return null;
}
