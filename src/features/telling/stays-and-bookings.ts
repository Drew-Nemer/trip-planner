/** "Where are we staying?" and "What is left to book?" */
import { readDay } from "@/features/add-plan/day-in-line";
import { stayName } from "@/features/itinerary/days";
import type { Activity } from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";
import { inLines, isOn, isStay } from "./answering";
import type { Facts } from "./facts";
import { plainTimes } from "./spoken";
import { namesOf } from "./words";

const MOST_NAMED = 6;

/** "Pine Lodge, Fri, Mar 5, 3:00 PM to Mon, Mar 8. 12 Main Street". */
function stayWords(stay: Activity): string {
  const { day, start_time, end_day, end_time, location } = stay;
  const at = (time: string | null) => (time ? `, ${formatTime(time)}` : "");
  const until = end_day ? ` to ${formatShortDay(end_day)}${at(end_time)}` : "";
  const name = stayName(stay.title);
  const place = location && location !== name ? ` ${location}.` : "";
  return `${name}: ${formatShortDay(day)}${at(start_time)}${until}.${place}`;
}

/** Everywhere they sleep, or where they do on the one day that was named. */
export function staysAt(
  said: string | undefined,
  { plans, around }: Facts,
): string {
  const stays = plans.filter((plan) => isOn(plan) && isStay(plan));
  if (stays.length === 0) return "No place to stay is on your plan yet.";
  const { day, outside } = said
    ? readDay(plainTimes(said), around)
    : { day: null, outside: null };
  if (outside) return `${outside} isn’t on this trip.`;
  if (!day) return inLines(stays, stayWords);
  const there = stays.filter(
    (stay) => stay.day <= day && day < (stay.end_day ?? "9999"),
  );
  return there.length > 0
    ? inLines(there, stayWords)
    : `No place to stay is on your plan for ${formatShortDay(day)}.`;
}

/** What still waits for a booking, by what the checks of the trip say. */
export const unbooked = (open: Activity[]): string =>
  open.length > 0
    ? `Not booked yet: ${namesOf(
        open.map(({ title }) => ({ name: title })),
        MOST_NAMED,
      )}.`
    : "Nothing on your plan waits for a booking.";
