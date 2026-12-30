import { shortClock } from "@/features/day-list/row-style";
import { partOfDay } from "@/features/itinerary/loose-time";
import { arrivesAt } from "@/features/travel/arrival";
import type { Activity } from "@/lib/database.types";
import {
  daysBetween,
  formatDays,
  formatMonthDay,
  formatShortDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { nextDay, type TrackStop } from "./track";

export type RowWords = { title: string; detail: string | null };

const isMorning = (clock: string) => clock.slice(0, 2) < "12";
const small = (words: string) => words[0].toLowerCase() + words.slice(1);

/** "7 to 9 PM": the half of the day once, when both times are in the same. */
function hours(plan: Activity, start: string): string {
  const { end_time: end } = plan;
  if (!end) return formatTime(start);
  const night = nextDay(plan);
  if (night) return `${formatTime(start)} to ${night} ${formatTime(end)}`;
  const from =
    isMorning(start) === isMorning(end)
      ? shortClock(start).replace(":00", "")
      : formatTime(start);
  return `${from} to ${formatTime(end)}`;
}

/** What is said of a stretch of the journey that has no name of its own. */
const UNNAMED = /^(leave|departs|arrives)$/i;

/**
 * "South Station to Moynihan Train Hall, 3 hr 55 min". With only one of the
 * two known, the row with the place says it.
 */
function journey(stops: TrackStop[]): string | null {
  if (stops.length !== 2) return null;
  const ends = stops.map(({ label }) => label);
  const way = !ends.some((end) => UNNAMED.test(end)) && ends.join(" to ");
  return [way, stops[0].gap].filter(Boolean).join(", ") || null;
}

/**
 * When a plan is, as the first row of the opened plan: "Friday, 7 to 9 PM",
 * and under it what comes before it, "Leave at 6:35 PM".
 */
export function whenRow(
  plan: Activity,
  /** From `trackFor`. */
  stops: TrackStop[],
  /** The trip has more than one Friday, so the date is said too. */
  isLong: boolean,
): RowWords {
  const { start_time: start } = plan;
  const day = plan.end_day
    ? formatDays(plan.day, plan.end_day)
    : isLong
      ? formatShortDay(plan.day)
      : formatWeekday(plan.day);
  const getsIn = arrivesAt(plan);
  if (!start && !getsIn) {
    const part = partOfDay(plan)?.toLowerCase();
    if (!part) return { title: day, detail: "No time yet" };
    if (/lunch|dinner/.test(part)) {
      return { title: `${day}, around ${part}`, detail: null };
    }
    return { title: `${day}${isLong ? "," : ""} ${part}`, detail: null };
  }
  const title = `${day}, ${
    getsIn ? `arrives ${formatTime(getsIn)}` : hours(plan, start ?? "")
  }`;
  const begins = stops.findIndex(({ at }) => at === start);
  const before = stops
    .slice(0, Math.max(begins, 0))
    .map(({ at, label }, index) => {
      const words = `${label} at ${formatTime(at)}`;
      return index > 0 ? small(words) : words;
    })
    .join(", ");
  const goes = plan.category === "travel" ? journey(stops.slice(begins)) : null;
  return { title, detail: [before, goes].filter(Boolean).join(". ") || null };
}

/**
 * The two days of a stay: "Check in Friday, 3 PM", and under it the date and
 * how many nights it is.
 */
export function stayRows(
  stay: Pick<Activity, "day" | "end_day" | "start_time" | "end_time">,
): { checkIn: RowWords; checkOut: RowWords } {
  const end = (name: string, day: string, time: string | null) =>
    `${name} ${formatWeekday(day)}${time ? `, ${formatTime(time)}` : ""}`;
  const { day, end_day: last } = stay;
  const nights = last ? daysBetween(day, last) : 0;
  return {
    checkIn: {
      title: end("Check in", day, stay.start_time),
      detail: `${formatMonthDay(day)}${
        nights > 0 ? `, ${nights} ${nights === 1 ? "night" : "nights"}` : ""
      }`,
    },
    checkOut: last
      ? {
          title: end("Check out", last, stay.end_time),
          detail: formatMonthDay(last),
        }
      : { title: "Check out", detail: "Which day?" },
  };
}
