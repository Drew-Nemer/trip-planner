/**
 * What a line leaves out because the trip says it already: "Dinner at 7:30",
 * right after "get ready for dinner at The Barn", is that dinner.
 */
import type { Activity } from "@/lib/database.types";
import type { Draft } from "./draft";
import { HOTEL } from "./parts";

/** As much of the other plans as it takes to know what is meant. */
export type OnTrip = Pick<Activity, "day" | "title" | "notes" | "category">;

const JUST_A_MEAL = /^(breakfast|brunch|lunch|dinner|supper)$/i;
const MEAL_IN_LINE =
  /\b(breakfast|brunch|lunch|dinner|supper)(?:\s+(?:reservations?|bookings?))?\b/i;
const GETTING_READY = /^getting (?:ready|dressed)\b/i;
const THERE = new RegExp(
  `\\b(?:get|go|head|getting|going|heading)(?:\\s+(?:over|up|down))?\\s+to\\s+(?=(?:the|our|my)\\s+${HOTEL}\\b)`,
  "i",
);
const TO_THE_HOTEL = new RegExp(
  `^(?:get|go|head|getting|going|heading) (?:(?:over|up|down) )?to (?:the|our|my) ${HOTEL}$`,
  "i",
);

/** Where she said this meal is, while she told of getting ready for it. */
function placeSaid(meal: string, day: string, plans: OnTrip[]): string | null {
  const that = plans.filter((plan) => plan.day === day);
  const at = new RegExp(`(?:^|\\b${meal} )at ([^.,;]+)`, "i");
  const isThere = new RegExp(`\\b${meal} at `, "i");
  const isNamed = that.some(
    ({ title }) => !GETTING_READY.test(title) && isThere.test(title),
  );
  if (isNamed) return null;
  const places = that
    .filter(({ title }) => GETTING_READY.test(title))
    .flatMap(({ title, notes }) => {
      const isFor = new RegExp(`\\b${meal}\\b`, "i");
      return isFor.test(`${title} ${notes ?? ""}`)
        ? (at.exec(title)?.[1] ?? at.exec(notes ?? "")?.[1] ?? [])
        : [];
    });
  const where = places.at(-1)?.trim();
  return where && !/^\d/.test(where) ? where : null;
}

/** The line, with what the other plans say of it. */
export function inTrip(
  line: string,
  { title, day }: Pick<Draft, "title" | "day">,
  plans: OnTrip[],
  days: string[],
): string {
  const [meal] = title.match(JUST_A_MEAL) ?? [];
  if (meal && day) {
    const where = placeSaid(meal, day, plans);
    return where ? line.replace(MEAL_IN_LINE, `$1 at ${where}`) : line;
  }
  if (!day || !TO_THE_HOTEL.test(title)) return line;
  // On the day they check in it is the way there, and later the way back.
  const checksIn = plans.some(
    (plan) => plan.category === "lodging" && plan.day === day,
  );
  const isFirst = checksIn || day === days[0];
  return line.replace(THERE, isFirst ? "travel to " : "back to ");
}
