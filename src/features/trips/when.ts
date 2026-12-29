import type { Trip } from "@/lib/database.types";
import { daysBetween, formatWeekday } from "@/lib/dates";

type Span = Pick<Trip, "start_date" | "end_date">;

const longDay = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  timeZone: "UTC",
});
const inFull = (day: string) => longDay.format(new Date(`${day}T00:00:00Z`));

/** From this many days before a trip on, its weekday says more than its date. */
const WEEK = 7;
/** Further off than this, a date without its year could be next month's. */
const YEAR = 330;

/** "June 12 to 19", "December 30 to January 2" or "June 12". */
export function tripDates({ start_date, end_date }: Span): string {
  const start = inFull(start_date);
  if (start_date === end_date) return start;
  const sameMonth = start_date.slice(0, 7) === end_date.slice(0, 7);
  return `${start} to ${sameMonth ? Number(end_date.slice(8)) : inFull(end_date)}`;
}

/**
 * When a trip is, as someone would say it today: "Friday, in 3 days" in the
 * week before, "Day 2 of 3" while it is on, and its dates until then.
 */
export function tripWhen(trip: Span, today: string | null): string {
  if (!today) return tripDates(trip);
  const away = daysBetween(today, trip.start_date);
  if (away <= 0 && today <= trip.end_date) {
    const days = daysBetween(trip.start_date, trip.end_date) + 1;
    return days === 1 ? "Today" : `Day ${1 - away} of ${days}`;
  }
  if (away === 1) return "Tomorrow";
  if (away > 1 && away <= WEEK) {
    return `${formatWeekday(trip.start_date)}, in ${away} days`;
  }
  return away > YEAR
    ? `${tripDates(trip)}, ${trip.end_date.slice(0, 4)}`
    : tripDates(trip);
}
