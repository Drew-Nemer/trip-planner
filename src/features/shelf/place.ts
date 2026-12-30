/**
 * Where a plan goes when it is dropped, or put somewhere by a tap: which day,
 * at what time, or only in what order. An idea can be placed without anyone
 * making up an hour for it, and anything placed can go back to the shelf.
 */
import type { DayContext } from "@/features/itinerary/day-problems";
import { byTime } from "@/features/itinerary/days";
import { sitsWell } from "@/features/itinerary/fits";
import { isMoment } from "@/features/itinerary/kinds";
import type { ByAMeal } from "@/features/itinerary/loose-time";
import {
  DAY_MINUTES,
  lengthOf,
  shifted,
  slotOf,
  toClock,
  toMinutes,
} from "@/features/itinerary/slots";
import { usualFor } from "@/features/itinerary/usual";
import type { Activity } from "@/lib/database.types";

/** Somewhere to put a plan. Minutes are after midnight. */
export type Spot =
  /** Back with the ideas that have no place yet. */
  | { to: "shelf" }
  /** On a day. A time it already has goes along. */
  | { to: "day"; day: string }
  /** Some part of a day: "afternoon". Null is any time. */
  | { to: "part"; day: string; at: number | null }
  /** At a time, such as one the app suggested. */
  | { to: "time"; day: string; at: number }
  /** In free time, which has no end when nothing comes after it. */
  | { to: "gap"; day: string; from: number; until: number | null }
  /**
   * Right before or after another plan. A time it already has goes along if it
   * says the same. Otherwise it has none there.
   */
  | { to: "beside"; plan: string; side: "before" | "after" };

/** Everything about a plan that putting it somewhere can change. */
export type Where = Pick<
  Activity,
  | "id"
  | "day"
  | "status"
  | "start_time"
  | "end_time"
  | "leave_at"
  | "place_at"
  | "on_shelf"
>;

export const whereOf = (plan: Activity): Where => ({
  id: plan.id,
  day: plan.day,
  status: plan.status,
  start_time: plan.start_time,
  end_time: plan.end_time,
  leave_at: plan.leave_at,
  place_at: plan.place_at,
  on_shelf: plan.on_shelf,
});

const STEP = 15;
/** Nothing is put later than this into an evening with no end. */
const NIGHT = 22 * 60;
/** Before the first plan of a day, and still in the morning of that day. */
const EARLY = 4 * 60;
/** Where a plan goes that is the only one with a place. */
const MORNING = 9 * 60;
const LAST = DAY_MINUTES - 1;

const NO_TIME = { start_time: null, end_time: null, leave_at: null };

/** The plan at another day and minute, as long as it was. */
function startingAt(plan: Activity, day: string, at: number): Where {
  const moved = plan.start_time
    ? shifted({ ...slotOf(plan), day }, at - toMinutes(plan.start_time))
    : null;
  return {
    ...whereOf(plan),
    ...NO_TIME,
    ...(moved ?? { day, start_time: toClock(at) }),
    place_at: null,
  };
}

/**
 * The first good minute in free time: once they are there from the plan
 * before, and early enough for the one after. Within that, the hours the
 * thing is usually done in, so dinner does not start at two.
 */
function minuteIn(
  plan: Activity,
  { day, from, until }: Extract<Spot, { to: "gap" }>,
  others: Activity[],
  context: DayContext,
): number {
  const up = (minute: number) => Math.ceil(minute / STEP) * STEP;
  const length = lengthOf(plan);
  const last = Math.max(from, until === null ? NIGHT : until - length);
  const likely = up(Math.max(from, Math.min(usualFor(plan).from, last)));
  const fits = (at: number) =>
    sitsWell({ ...plan, ...startingAt(plan, day, at) }, others, context);
  for (let at = likely; at <= last; at += STEP) if (fits(at)) return at;
  for (let at = up(from); at < likely; at += STEP) if (fits(at)) return at;
  // Too short for it, or too far away. It goes where it was dropped, and the
  // day says what is wrong with that.
  return up(from) < (until ?? DAY_MINUTES) ? up(from) : from;
}

/** Where a plan stands in its day, in minutes, or null for the end of it. */
const standsAt = (plan: Activity): number | null =>
  plan.start_time ? toMinutes(plan.start_time) : plan.place_at;

/** When a plan is behind them: at its end, or about an hour on. */
function overBy(plan: Activity): number {
  const start = standsAt(plan) ?? 0;
  if (!plan.start_time) return start + 1;
  if (isMoment(plan)) return start;
  const end = plan.end_time ? toMinutes(plan.end_time) : start + 60;
  return end >= start ? end : LAST;
}

/**
 * Gives a plan its place in an order. It gets a minute between the ones on
 * either side of it. When there is none left, the plans without a time around
 * it move a little too, which nobody sees: the minutes only sort.
 */
export function between(
  order: Activity[],
  index: number,
): { id: string; place_at: number | null }[] {
  const plan = order[index];
  const before = order[index - 1];
  const after = order[index + 1];
  const above = before ? standsAt(before) : null;
  const below = after ? standsAt(after) : null;
  // Below a plan that is at any time there is no order to be in.
  if (before && above === null) return [{ id: plan.id, place_at: null }];
  const first = above === null ? EARLY : before?.start_time ? above : above + 1;
  const last = below === null ? LAST : below - 1;
  if (first <= last) {
    const wish = before
      ? overBy(before)
      : below === null
        ? MORNING
        : below - 60;
    return [{ id: plan.id, place_at: Math.min(Math.max(wish, first), last) }];
  }

  let from = index;
  while (from > 0 && !order[from - 1].start_time) from -= 1;
  let to = index;
  while (order[to + 1] && !order[to + 1].start_time && standsAt(order[to + 1]))
    to += 1;
  const start = order[from - 1] ? (standsAt(order[from - 1]) ?? 0) : EARLY;
  const end = order[to + 1] ? (standsAt(order[to + 1]) ?? LAST) : LAST;
  const run = order.slice(from, to + 1);
  return run.map(({ id }, at) => ({
    id,
    place_at: Math.max(
      0,
      Math.min(
        start + Math.floor(((at + 1) * (end - start)) / (run.length + 1)),
        end - 1,
      ),
    ),
  }));
}

/**
 * The place of "after lunch" on a day: right beside its lunch, or at about
 * that time when there is none. `plans` are the day's, in order.
 */
export function placeByAMeal(
  plans: Activity[],
  { meal, side, otherwise }: Pick<ByAMeal, "meal" | "side" | "otherwise">,
): number {
  const index = plans.findIndex(({ title }) => meal.test(title));
  const found = plans[index];
  if (!found || standsAt(found) === null) return otherwise;
  const loose = { ...found, ...NO_TIME, id: "", place_at: null };
  const order = [...plans];
  const at = side === "after" ? index + 1 : index;
  order.splice(at, 0, loose);
  return between(order, at).find(({ id }) => !id)?.place_at ?? otherwise;
}

/**
 * Whether a plan stands right before or after another one, at their times.
 * Plans that start together, as when two people split up, stand side by side:
 * none of them is before the others.
 */
function isBeside(
  plan: Activity,
  next: Activity,
  side: "before" | "after",
  order: Activity[],
): boolean {
  const together = (a: Activity, b: Activity) =>
    a.start_time !== null && a.start_time === b.start_time;
  const all = [
    ...order.filter((each) => each === next || !together(each, plan)),
    plan,
  ].sort(byTime);
  const beside = all[all.indexOf(plan) + (side === "after" ? -1 : 1)];
  return beside !== undefined && (beside === next || together(beside, next));
}

/**
 * What changes when a plan is put somewhere: the plan itself first, and now
 * and then the order of a few others beside it.
 */
export function put(
  plan: Activity,
  spot: Spot,
  plans: Activity[],
  context: DayContext,
): Where[] {
  const others = plans.filter(({ id }) => id !== plan.id);
  // Once it has a place it is a plan. Only a maybe that just moves to another
  // day stays a maybe.
  const settled: Activity = {
    ...plan,
    on_shelf: false,
    status:
      plan.status === "idea" && (plan.on_shelf || spot.to !== "day")
        ? "planned"
        : plan.status,
  };
  const was = whereOf(settled);
  switch (spot.to) {
    case "shelf":
      return [
        { ...was, ...NO_TIME, place_at: null, on_shelf: true, status: "idea" },
      ];
    case "day":
      return [{ ...was, day: spot.day }];
    case "part":
      return [{ ...was, ...NO_TIME, day: spot.day, place_at: spot.at }];
    case "time":
      return [startingAt(settled, spot.day, spot.at)];
    case "gap":
      return [
        startingAt(settled, spot.day, minuteIn(settled, spot, others, context)),
      ];
    case "beside": {
      const next = others.find(({ id }) => id === spot.plan);
      if (!next) return [was];
      const order = others
        // Maybes wait at the end of the day, out of the order.
        .filter(({ day, status }) => day === next.day && status !== "idea")
        .sort(byTime);
      const timed = { ...settled, day: next.day, place_at: null };
      if (timed.start_time && isBeside(timed, next, spot.side, order)) {
        return [whereOf(timed)];
      }
      const loose = { ...timed, ...NO_TIME };
      const index =
        order.findIndex(({ id }) => id === next.id) +
        (spot.side === "after" ? 1 : 0);
      order.splice(Math.max(index, 0), 0, loose);
      const places = between(order, order.indexOf(loose));
      const byId = new Map(others.map((other) => [other.id, other]));
      return places
        .map(({ id, place_at }) => ({
          ...whereOf(byId.get(id) ?? loose),
          place_at,
        }))
        .sort((a, b) => Number(b.id === plan.id) - Number(a.id === plan.id));
    }
  }
}
