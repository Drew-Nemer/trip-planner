import { partOfDay } from "@/features/itinerary/loose-time";
import type { Activity } from "@/lib/database.types";
import {
  daysBetween,
  formatDays,
  formatMonthDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";

/** From this many days on, a weekday comes twice. */
const A_WEEK = 7;

/** "Fri", or "Jan 8" on a trip that has two Fridays. */
export type DayWord = (day: string) => string;
export const dayWordIn =
  (trip: { start_date: string; end_date: string }): DayWord =>
  (day) =>
    daysBetween(trip.start_date, trip.end_date) < A_WEEK &&
    trip.start_date <= day &&
    day <= trip.end_date
      ? shortWeekday(day)
      : formatMonthDay(day);

const isDate = (word: string) => /\d/.test(word);

export const shortWeekday = (day: string) => formatWeekday(day).slice(0, 3);

/** The words between two things on a line, without the ones that aren't there. */
const listed = (...parts: (string | null | false)[]) =>
  parts.filter(Boolean).join(", ");

const booked = ({ status, confirmation }: Activity) =>
  (status === "booked" || Boolean(confirmation?.trim())) && "booked";

/** "Maybe" stands in front, as it is about all that follows. */
const maybe = ({ status }: Activity) => status === "idea" && "maybe";

const capitalised = (text: string) =>
  text && text[0].toUpperCase() + text.slice(1);

/** "Fri 9 AM to 1:10 PM, booked", for the way there or home. */
export function wayWords(plan: Activity, on: DayWord): string {
  const day = on(plan.day);
  const start = plan.start_time
    ? formatTime(plan.start_time)
    : partOfDay(plan)?.toLowerCase();
  const end = plan.end_time && formatTime(plan.end_time);
  const time = [start, end].filter(Boolean).join(" to ");
  return capitalised(
    listed(
      maybe(plan),
      // "Jan 8, 9 AM", since "Jan 8 9 AM" runs together.
      time ? `${day}${isDate(day) ? "," : ""} ${time}` : day,
      booked(plan),
    ),
  );
}

/** "Fri to Sun, booked", or "Jan 8 to 12, booked" on a long trip. */
export function stayWords(stay: Activity, on: DayWord): string {
  return capitalised(
    listed(maybe(stay), daysWords(stay.day, stay.end_day, on), booked(stay)),
  );
}

function daysWords(from: string, to: string | null, on: DayWord): string {
  if (!to || to <= from) return on(from);
  return isDate(on(from)) || isDate(on(to))
    ? formatDays(from, to).replace(" – ", " to ")
    : `${on(from)} to ${on(to)}`;
}

/** "No bed for Sat night", "No bed on Jan 8", or "No bed from Fri to Sun". */
export function noBedWords(first: string, out: string, on: DayWord): string {
  if (daysBetween(first, out) > 1) {
    return `No bed from ${daysWords(first, out, on)}`;
  }
  const day = on(first);
  return isDate(day) ? `No bed on ${day}` : `No bed for ${day} night`;
}
