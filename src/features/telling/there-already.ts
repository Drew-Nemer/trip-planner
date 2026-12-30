/**
 * Finds the plan that a line speaks of as if it were new. "Breakfast is at 9
 * on Sunday" tells of the breakfast that is there, and would make a second
 * one: which of the two it is, only she can say.
 */
import type { Around } from "@/features/add-plan/day-in-line";
import type { Draft } from "@/features/add-plan/draft";
import { nameKey } from "@/features/packing/words";
import { type Named, plansCalled } from "./called";
import { plainTimes, withoutFillers } from "./spoken";

/** "The spa starts at 11": something that goes by its name, and when it is. */
const STATED =
  /^(?:(?:the|our|my) )?(\S.*?)(?:'s| is| are| comes?| arrives?| leaves?| starts?| begins?| opens?| departs?| gets (?:in|here|there))(?: (?:now|actually|only|already|still))* (?:at|around|about|by|from|on) /i;
const NO_THING =
  /^(?:i|we|you|he|she|it|they|this|that|there|here|who|what|which|where|when|everyone|everybody|(?:.* )?check(?:ing)?[ -]?(?:in|out))$/i;

/** What a sentence says the time of: "coach" in "the coach comes at 3:15". */
export function statedOf(said: string): string | null {
  const [, what = ""] = withoutFillers(plainTimes(said)).match(STATED) ?? [];
  return what && !NO_THING.test(what) ? what : null;
}

/** "Dinner" in "Birthday dinner at Joe's", and none in "nap before dinner". */
const IS_MEAL =
  /^(?:(?!(?:for|to|before|after|until|till|from|and)\b)\S+ )*?(breakfast|brunch|lunch|dinner|supper)\b/i;

export const mealIn = (title: string) => title.match(IS_MEAL)?.[1] ?? null;

export type There<Plan> = {
  plans: Plan[];
  /** They were spoken of, and the line gives them no other name. */
  isStated: boolean;
};

/** The plans that a new one may be after all, or none. */
export function thereAlready<Plan extends Named>(
  { title, day, isDayOpen }: Pick<Draft, "title" | "day" | "isDayOpen">,
  said: string,
  plans: Plan[],
  around: Around,
): There<Plan> {
  const on = plans.filter(({ status }) => status !== "skipped");
  const what = statedOf(said);
  // "Dinner is at 6" may be any dinner of the trip.
  const stated = what && isDayOpen ? plansCalled(what, on, around) : [];
  if (stated.length > 0) return { plans: stated, isStated: true };
  const thatDay = on.filter((plan) => plan.day === day);
  const same = thatDay.filter((one) => nameKey(one.title) === nameKey(title));
  if (same.length > 0) return { plans: same, isStated: false };
  const meal = mealIn(title);
  const meals = meal ? plansCalled(meal, thatDay, around) : [];
  if (meals.length > 0) return { plans: meals, isStated: false };
  const found = what && !isDayOpen ? plansCalled(what, thatDay, around) : [];
  return { plans: found, isStated: true };
}
