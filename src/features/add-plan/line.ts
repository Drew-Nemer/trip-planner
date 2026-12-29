import {
  type ByAMeal,
  LOOSE_TIMES,
  type LooseTime,
  readByAMeal,
  readLooseTime,
  readPhrase,
} from "@/features/itinerary/loose-time";
import {
  parseQuickActivity,
  type QuickActivity,
} from "@/features/itinerary/quick-add";
import { type Around, readDay } from "./day-in-line";

export type ReadLine = QuickActivity & {
  /** The day the words name, if they do. */
  day: string | null;
  /** A day they name that is not on the trip. */
  outside: string | null;
  /** The part of the day, for a line with no clock time. */
  part: LooseTime | null;
  /** It is only the kind of meal that says so: "Lunch at the deli". */
  byName: boolean;
  /** "after lunch", for a line with no clock time. */
  meal: ByAMeal | null;
};

const lift = (title: string) => title[0].toUpperCase() + title.slice(1);

/**
 * Reads one typed line as a plan: its name, its kind, its day and when it is.
 * "Fri dinner 7pm" is dinner on Friday at 19:00, "Museum Sat afternoon" is a
 * museum with no set hour, and "Skating after lunch" stands beside the lunch.
 */
export function readLine(text: string, around: Around): ReadLine | null {
  const { rest, day, part: dayPart, outside } = readDay(text, around);
  // "Hike at 6 in the morning": the words say which 6 it is.
  const phrase = readPhrase(rest);
  const said = phrase.part ?? dayPart;
  const timed = parseQuickActivity(
    phrase.title,
    LOOSE_TIMES.find(({ key }) => key === said)?.key,
  );
  const none = { day, outside, part: null, byName: false, meal: null };
  if (timed?.start_time) return { ...timed, ...none };
  // Without an hour, "Fri" or "in the morning" alone is still a name.
  const plain = parseQuickActivity(phrase.title) ?? parseQuickActivity(text);
  if (!plain) return null;
  const meal = readByAMeal(plain.title);
  if (meal) return { ...plain, title: lift(meal.title), ...none, meal };
  const part = said ?? readLooseTime(plain.title).part;
  return { ...plain, ...none, part, byName: said === null && part !== null };
}
