import type { Activity, Trip } from "@/lib/database.types";
import { addDays } from "@/lib/dates";

/** Escapes text for an iCalendar value (RFC 5545, section 3.3.11). */
function escapeText(text: string): string {
  return text
    .replace(/\\/g, "\\\\")
    .replace(/([,;])/g, "\\$1")
    .replace(/\r?\n/g, "\\n");
}

/** Lines longer than 75 bytes must be folded onto continuation lines. */
function fold(line: string): string {
  const parts: string[] = [];
  let rest = line;
  while (new TextEncoder().encode(rest).length > 75) {
    // Cut by characters, staying well inside the byte limit for non-Latin text.
    let cut = 70;
    while (new TextEncoder().encode(rest.slice(0, cut)).length > 73) cut -= 5;
    parts.push(rest.slice(0, cut));
    rest = ` ${rest.slice(cut)}`;
  }
  return [...parts, rest].join("\r\n");
}

const compactDay = (day: string) => day.replaceAll("-", "");
const compactTime = (time: string) => time.replaceAll(":", "").slice(0, 6);

function addHour(day: string, time: string): { day: string; time: string } {
  const hour = Number(time.slice(0, 2)) + 1;
  return hour < 24
    ? { day, time: `${String(hour).padStart(2, "0")}${time.slice(2)}` }
    : { day: addDays(day, 1), time: `00${time.slice(2)}` };
}

/**
 * When a timed plan is over: on the day it says, or the morning after when
 * its end is an earlier hour than its start, such as 11 PM to 1:30 AM. A
 * calendar drops an event that ends before it begins.
 */
function endOf(activity: Activity, start: string) {
  const time = activity.end_time?.padEnd(8, ":00");
  if (!time) return addHour(activity.day, start);
  if (activity.end_day && activity.end_day > activity.day) {
    return { day: activity.end_day, time };
  }
  if (time === start) return addHour(activity.day, start);
  return { day: time < start ? addDays(activity.day, 1) : activity.day, time };
}

/**
 * When an event happens. Times are "floating": 7 PM means 7 PM wherever the
 * phone is, which matches how the plan is written. Untimed plans and stays
 * become all-day events.
 */
function timing(activity: Activity): string[] {
  if (!activity.start_time || activity.category === "lodging") {
    const lastDay = activity.end_day ?? activity.day;
    // All-day events end on the morning after their last day. A stay ends on
    // check-out day itself, since nobody sleeps there that night.
    const end =
      activity.category === "lodging" && activity.end_day
        ? lastDay
        : addDays(lastDay, 1);
    return [
      `DTSTART;VALUE=DATE:${compactDay(activity.day)}`,
      `DTEND;VALUE=DATE:${compactDay(end)}`,
    ];
  }
  const start = activity.start_time.padEnd(8, ":00");
  const end = endOf(activity, start);
  return [
    `DTSTART:${compactDay(activity.day)}T${compactTime(start)}`,
    `DTEND:${compactDay(end.day)}T${compactTime(end.time)}`,
  ];
}

function describe(activity: Activity): string {
  return [
    activity.confirmation && `Confirmation: ${activity.confirmation}`,
    activity.phone && `Phone: ${activity.phone}`,
    activity.notes,
  ]
    .filter(Boolean)
    .join("\n");
}

/**
 * A trip's plans as an iCalendar feed that a calendar app can subscribe to.
 * "Maybe" and skipped plans are left out so the calendar only shows what is
 * actually happening.
 */
export function buildCalendar(
  trip: Trip,
  activities: Activity[],
  now: Date,
): string {
  const stamp = `${now.toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`;
  const events = activities
    .filter((a) => a.status !== "idea" && a.status !== "skipped")
    .flatMap((activity) => {
      const description = describe(activity);
      return [
        "BEGIN:VEVENT",
        `UID:${activity.id}@trip-planner`,
        `DTSTAMP:${stamp}`,
        ...timing(activity),
        `SUMMARY:${escapeText(activity.title)}`,
        activity.location && `LOCATION:${escapeText(activity.location)}`,
        description && `DESCRIPTION:${escapeText(description)}`,
        activity.url && `URL:${activity.url}`,
        "END:VEVENT",
      ];
    });
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Trip planner//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${escapeText(trip.name)}`,
    // Ask subscribed calendars to check for changes hourly.
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
    ...events,
    "END:VCALENDAR",
  ]
    .filter((line): line is string => Boolean(line))
    .map(fold)
    .join("\r\n")
    .concat("\r\n");
}
