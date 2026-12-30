/** Finds what on the trip is meant by "dinner", "the spa" or "my boots". */
import { type Around, readDay } from "@/features/add-plan/day-in-line";
import { parseQuickActivity } from "@/features/itinerary/quick-add";
import { toMinutes } from "@/features/itinerary/slots";
import { BAG_KINDS, readKind } from "@/features/packing/bags";
import { findThings } from "@/features/packing/typing";
import { nameKey, plain } from "@/features/packing/words";
import type { Activity, Bag, PackingItem } from "@/lib/database.types";
import { plainTimes } from "./spoken";

/** Words that say nothing of which one it is. */
const SMALL =
  /^(?:the|a|an|our|my|at|in|on|of|for|with|to|and|reservations?|bookings?|appointments?|plans?|o|whole|thing)$/;

export const wordsOf = (text: string) =>
  plain(text)
    .replace(/[^\p{L}\p{N}' ]+/gu, " ")
    .replace(/'s?\b/g, "")
    .split(" ")
    .filter((word) => word && !SMALL.test(word));

/** As much of a plan as it takes to know what it is called. */
export type Named = Pick<
  Activity,
  | "title"
  | "day"
  | "start_time"
  | "place_at"
  | "status"
  | "location"
  | "category"
  | "travel_mode"
>;

const hourOf = ({ start_time, place_at }: Named) =>
  start_time ? toMinutes(start_time) : (place_at ?? null);
const isMeal =
  (from: number, until: number) =>
  (plan: Named): boolean => {
    const at = hourOf(plan);
    return plan.category === "food" && at !== null && at >= from && at < until;
  };

/** A plan that is not named so may still be somebody's "dinner". */
const KINDS: [RegExp, (plan: Named) => boolean][] = [
  [/^(?:breakfast|brunch)$/, isMeal(5 * 60, 11.5 * 60)],
  [/^lunch$/, isMeal(11 * 60, 15.5 * 60)],
  [/^(?:dinner|supper)$/, isMeal(16.5 * 60, 23 * 60)],
  [
    /^(?:hotel|lodge|inn|airbnb|cabin|stay|room|checkin|lodging)$/,
    ({ category }) => category === "lodging",
  ],
  [/^(?:flight|plane)$/, ({ travel_mode }) => travel_mode === "plane"],
  [/^train$/, ({ travel_mode }) => travel_mode === "train"],
  [/^bus$/, ({ travel_mode }) => travel_mode === "bus"],
  [/^shuttle$/, ({ travel_mode }) => travel_mode === "shuttle"],
  [
    /^(?:drive|ride|car)$/,
    ({ category, travel_mode }) =>
      category === "travel" &&
      (travel_mode === null || travel_mode === "drive"),
  ],
];

/** "Get ready for dinner" is about a dinner, and not the dinner. */
const IS_AROUND =
  /^(?:get(?:ting)? (?:ready|dressed)|leave|pack|walk|drive)\b/i;

const starts = (words: string[], inside: string[]) =>
  words.every((word) => inside.some((one) => one.startsWith(word)));

/**
 * The plans a name may mean, soonest first. "Friday's dinner" is only the one
 * on Friday, "the 9:30 train" the one at half past nine. What is still to
 * come is meant before what is over.
 */
export function plansCalled<Plan extends Named>(
  what: string,
  plans: Plan[],
  around: Around,
): Plan[] {
  const said = plainTimes(what).replace(/(day|tonight|tomorrow)'s\b/gi, "$1");
  const { rest, day } = readDay(said, around);
  const read = parseQuickActivity(rest);
  const at = read?.start_time ?? null;
  const words = wordsOf(at && read ? read.title : rest);
  const possible = plans.filter(
    (plan) =>
      plan.status !== "skipped" &&
      (day === null || plan.day === day) &&
      (at === null || plan.start_time?.slice(0, 5) === at),
  );
  if (words.length === 0) return at || day ? possible : [];

  const ways: ((plan: Plan) => boolean)[] = [
    ({ title }) => starts(words, wordsOf(title)),
    (plan) =>
      words.length === 1 &&
      KINDS.some(([word, is]) => word.test(words[0]) && is(plan)),
    ({ title, location }) =>
      starts(words, wordsOf(`${title} ${location ?? ""}`)),
  ];
  const found = ways
    .map((is) => possible.filter(is))
    .find((some) => some.length > 0);
  if (!found) return [];
  const itself = IS_AROUND.test(rest)
    ? found
    : found.filter(({ title }) => !IS_AROUND.test(title));
  const meant = itself.length > 0 ? itself : found;
  const { today } = around;
  const ahead = today ? meant.filter((plan) => plan.day >= today) : meant;
  return ahead.length > 0 ? ahead : meant;
}

/** Those a name may mean, today's alone when one of them is today. */
export function plansMeant(
  what: string,
  plans: Activity[],
  around: Around,
): Activity[] {
  const found = plansCalled(what, plans, around);
  const today = found.filter(({ day }) => day === around.today);
  if (today.length === 1) return today;
  const inView = (plan: Activity) => Number(plan.day !== around.near);
  return [...found].sort((a, b) => inView(a) - inView(b));
}

/**
 * The things a name may mean: those that are called so, else those that have
 * its words. Whoever's they are comes before the others'.
 */
export function thingsCalled(
  name: string,
  things: PackingItem[],
  owner: string | null | undefined,
): PackingItem[] {
  const same = things.filter((item) => nameKey(item.name) === nameKey(name));
  const found = same.length > 0 ? same : findThings(things, name);
  if (owner === undefined) return found;
  const theirs = found.filter((item) => item.person_id === owner);
  if (theirs.length > 0) return theirs;
  const shared = found.filter((item) => item.person_id === null);
  return shared.length > 0 ? shared : found;
}

/** What is much like it, for asking: "black leather boots" and Black boots. */
export function thingsLike(name: string, things: PackingItem[]) {
  const last = nameKey(name).split(" ").at(-1);
  return things.filter((item) => nameKey(item.name).split(" ").at(-1) === last);
}

/** A bag on wheels goes by all of these, whichever it was saved as. */
const ON_WHEELS = /^(?:suitcase|luggage|case|carry on|roller)$/;
const isOnWheels = ({ kind }: Pick<Bag, "kind">) =>
  /^(?:suitcase|carry_on)$/.test(readKind(kind));

/** "The blue suitcase", "my carry-on". */
export function bagCalled<Some extends Pick<Bag, "name" | "kind">>(
  what: string | undefined,
  bags: Some[],
): Some | null {
  if (!what) return null;
  const words = wordsOf(what.replace(/-/g, " "));
  if (words.length === 0) return null;
  const named = bags.filter((bag) =>
    starts(words, wordsOf(bag.name.replace(/-/g, " "))),
  );
  if (named.length > 0) return named[0];
  const ofKind = bags.filter((bag) => {
    const { label } = BAG_KINDS[readKind(bag.kind)];
    return starts(words, wordsOf(label.replace(/-/g, " ")));
  });
  if (ofKind.length > 0) return ofKind.length === 1 ? ofKind[0] : null;
  const spoken = words.join(" ");
  const other = ON_WHEELS.test(spoken) ? bags.filter(isOnWheels) : [];
  return other.length === 1 ? other[0] : null;
}
