/**
 * That the line can change a plan as well as add one, said with a plan of
 * theirs: “Move Saturday’s dinner to 8”.
 */
import { formatWeekday } from "@/lib/dates";
import type { OnTrip } from "./in-trip";

/** What everybody calls by one word, with a time that suits it. */
const MEALS = [
  { meal: "dinner", at: 8 },
  { meal: "lunch", at: 1 },
  { meal: "breakfast", at: 9 },
];
const GETTING_READY = /^getting (?:ready|dressed)\b/i;
/** From this many days on, a weekday comes twice. */
const A_WEEK = 7;

/** Null when no meal of theirs can be meant by so few words. */
export function changeToSay(
  plans: Pick<OnTrip, "title" | "day">[],
  days: string[],
): string | null {
  for (const { meal, at } of MEALS) {
    const isIt = new RegExp(`\\b${meal}\\b`, "i");
    const those = plans.filter(
      ({ title }) => isIt.test(title) && !GETTING_READY.test(title),
    );
    if (those.length === 1) return `Move ${meal} to ${at}`;
    if (days.length > A_WEEK) continue;
    const day = days.find(
      (one) => those.filter((plan) => plan.day === one).length === 1,
    );
    if (day) return `Move ${formatWeekday(day)}’s ${meal} to ${at}`;
  }
  return null;
}
