/**
 * Where a plan fits. Answers three questions: what is the nearest time this
 * plan could move to, when is a day still open, and where in the trip could
 * something nobody has placed yet go. Every answer passes the same rules
 * that look for mistakes, so moving a plan never trades one for another.
 */
import { kilometres, type Point, pointOf } from "@/features/travel/between";
import type { Activity, Trip } from "@/lib/database.types";
import { daysBetween, eachDay, formatTime } from "@/lib/dates";
import { type DayContext, inOrder, pairProblem } from "./day-problems";
import { isMoment, planKind } from "./kinds";
import {
  DAY_MINUTES,
  dayStart,
  isFirm,
  isStay,
  lengthOf,
  type PlanSlot,
  shifted,
  slotOf,
  spanOf,
  toClock,
  toMinutes,
} from "./slots";
import { usualFor } from "./usual";

/** From one minute of the day to another, after midnight. */
export type Stretch = { from: number; to: number };

/** A place in the trip for something that has none yet. */
export type Fit = {
  day: string;
  /** Null on a day with nothing at a set time: the day itself is enough. */
  start_time: string | null;
  /**
   * For a plan with no time, where it stands in the day, in minutes after
   * midnight. Only for putting it in order, never shown as a time.
   */
  place_at: number | null;
  /** How long it is expected to take. */
  minutes: number;
  /** "Free from 2 PM to 6:30 PM", or "Nothing planned yet". */
  words: string;
};

const STEP = 15;
/** A day out, for suggesting: nobody is offered a museum at 6 AM. */
const MORNING = 8 * 60;
const NIGHT = 22 * 60;
/** A meal moved farther than this is a different meal. */
const FAR_FOR_A_MEAL = 90;
const FAR = 240;
/** An opening shorter than this is a pause, not free time. */
const WORTH_NAMING = 120;

const label = (plan: Activity) => planKind(plan).label;

/** The plans at a set time on a day, or on the night before or after it. */
function timedAround(day: string, plans: Activity[]): Activity[] {
  return plans.filter(
    (plan) =>
      plan.start_time !== null &&
      isFirm(plan) &&
      !isStay(plan) &&
      Math.abs(daysBetween(day, plan.day)) <= 1,
  );
}

/** True when a plan would sit well with every other plan. */
export function sitsWell(
  plan: Activity,
  plans: Activity[],
  context: DayContext,
): boolean {
  return timedAround(plan.day, plans).every(
    (other) =>
      other.id === plan.id ||
      !pairProblem(...inOrder(plan, other, context), context, true),
  );
}

/**
 * The hours of a day they can be out and about: from when they are up, or
 * have arrived, until they set off for home or go to bed.
 */
export function outAndAbout(
  day: string,
  trip: Pick<Trip, "start_date" | "end_date">,
  plans: Activity[],
): Stretch {
  const today = plans.filter(
    (plan) => plan.day === day && isFirm(plan) && plan.start_time,
  );
  let from = MORNING;
  let to = NIGHT;
  for (const plan of today) {
    const start = toMinutes(plan.start_time as string);
    if (label(plan) === "Wake up" && start < NIGHT)
      from = Math.max(from, start);
    // An early night counts; a nap in the afternoon does not.
    if (label(plan) === "Sleep" && start >= 18 * 60) to = Math.min(to, start);
  }
  const journeys = today
    .filter((plan) => plan.category === "travel")
    .sort((a, b) =>
      (a.start_time as string).localeCompare(b.start_time as string),
    );
  if (day === trip.start_date) {
    const first = journeys[0];
    const arrives = first && spanOf(first)?.end;
    if (arrives) {
      from = Math.max(from, arrives - dayStart(day));
    } else {
      // How they get there is not in the plan, so the day starts with the
      // first thing that is.
      const known = today.map((plan) => toMinutes(plan.start_time as string));
      if (known.length > 0) from = Math.max(from, Math.min(...known));
    }
  }
  if (day === trip.end_date) {
    const home = journeys.findLast(goesHome);
    if (home) to = Math.min(to, toMinutes(home.start_time as string));
  }
  return { from: Math.min(from, DAY_MINUTES), to: Math.max(to, 0) };
}

/** True for the journey home: "Drive home", "Flight home to Boston". */
export function goesHome(plan: Pick<Activity, "title" | "category">): boolean {
  return (
    plan.category === "travel" &&
    /\bhome\b/i.test(plan.title) &&
    !/\b(?:leave|from|out of)\s+home\b/i.test(plan.title)
  );
}

/**
 * The nearest time the same day that this plan could start instead, in steps
 * of a quarter of an hour, or null when there is none close by. Later wins
 * over earlier when both are as near.
 */
export function nearestFit(
  plan: Activity,
  plans: Activity[],
  trip: Pick<Trip, "start_date" | "end_date">,
  context: DayContext,
  /** Nothing before this minute of the plan's day, for a day under way. */
  notBefore = 0,
): PlanSlot | null {
  if (!plan.start_time) return null;
  const now = toMinutes(plan.start_time);
  const length = lengthOf(plan);
  const others = plans.filter((other) => other.id !== plan.id);
  const open = outAndAbout(plan.day, trip, others);
  const usual = usualFor(plan);
  // The hour somebody chose is never out of bounds for their own plan.
  const from = Math.max(
    Math.min(open.from, now),
    plan.category === "food" ? Math.min(usual.from, now) : 0,
    notBefore,
  );
  const latest = Math.min(
    Math.max(open.to - Math.min(length, 60), now),
    plan.category === "food" ? Math.max(usual.to, now) : DAY_MINUTES,
  );
  const reach = plan.category === "food" ? FAR_FOR_A_MEAL : FAR;
  const starts: number[] = [];
  for (let at = 0; at < DAY_MINUTES; at += STEP) {
    if (at === now || at < from || at > latest) continue;
    if (Math.abs(at - now) <= reach) starts.push(at);
  }
  starts.sort((a, b) => Math.abs(a - now) - Math.abs(b - now) || b - a);
  for (const start of starts) {
    const slot = shifted(slotOf(plan), start - now);
    if (slot && sitsWell({ ...plan, ...slot }, others, context)) return slot;
  }
  return null;
}

/**
 * The parts of a day with nothing in them, once getting to the next plan and
 * getting ready for it are taken out. Pauses under two hours are left out.
 */
export function freeStretches(
  day: string,
  plans: Activity[],
  trip: Pick<Trip, "start_date" | "end_date">,
  { timings }: Pick<DayContext, "timings">,
): Stretch[] {
  const bounds = outAndAbout(day, trip, plans);
  const midnight = dayStart(day);
  const taken = timedAround(day, plans)
    .flatMap((plan) => {
      const span = spanOf(plan, true);
      if (!span || (isMoment(plan) && label(plan) !== "Get ready")) return [];
      const timing = timings.get(plan.id);
      const setOff = timing?.getReadyBy ?? timing?.leaveBy;
      const start = span.start - midnight;
      const from =
        setOff && plan.day === day ? Math.min(toMinutes(setOff), start) : start;
      return [{ from, to: (span.end ?? span.start) - midnight }];
    })
    .filter((span) => span.to >= 0 && span.from < DAY_MINUTES)
    .sort((a, b) => a.from - b.from);

  const free: Stretch[] = [];
  let at = bounds.from;
  for (const span of taken) {
    if (span.from - at >= WORTH_NAMING) {
      free.push({ from: at, to: Math.min(span.from, bounds.to) });
    }
    at = Math.max(at, span.to);
  }
  if (bounds.to - at >= WORTH_NAMING) free.push({ from: at, to: bounds.to });
  return free.filter((span) => span.to - span.from >= WORTH_NAMING);
}

export type OpenDay = {
  day: string;
  stretches: Stretch[];
  /** "1 PM to 7 PM", or "8 AM to 11 AM, from 3 PM". */
  words: string;
};

/**
 * When each day of the trip is open, for the days that have a plan at a set
 * time. The others are open all day, which goes without saying.
 */
export function openTimes(
  plans: Activity[],
  trip: Pick<Trip, "start_date" | "end_date">,
  context: Pick<DayContext, "timings">,
  now?: { day: string; minute: number },
): OpenDay[] {
  return eachDay(trip.start_date, trip.end_date).flatMap((day) => {
    if (now && day < now.day) return [];
    const timed = plans.some(
      (plan) =>
        plan.day === day && plan.start_time && isFirm(plan) && !isStay(plan),
    );
    if (!timed) return [];
    const earliest = now?.day === day ? Math.ceil(now.minute / STEP) * STEP : 0;
    const stretches = freeStretches(day, plans, trip, context)
      .map(({ from, to }) => ({ from: Math.max(from, earliest), to }))
      .filter(({ from, to }) => to - from >= WORTH_NAMING);
    if (stretches.length === 0) return [];
    return [{ day, stretches, words: stretches.map(sayStretch).join(", ") }];
  });
}

/** "2 PM to 6:30 PM", "from 7 PM" when nothing comes after, or "all day". */
export function sayStretch({ from, to }: Stretch): string {
  if (from <= MORNING && to >= NIGHT) return "all day";
  const start = formatTime(toClock(from));
  return to >= NIGHT
    ? `from ${start}`
    : `${start} to ${formatTime(toClock(to))}`;
}

/** How far a plan is from where they already are that day, in kilometres. */
function outOfTheWay(place: Point | null, near: Activity[]): number {
  if (!place) return 0;
  const far = near.flatMap((plan) => {
    const point = pointOf(plan);
    return point ? [kilometres(place, point)] : [];
  });
  return far.length > 0 ? Math.min(...far) : 0;
}

/**
 * The best places in the trip for something with no day yet, one for each day
 * it fits, best first: a day that already takes them nearby, then the
 * emptier day, then the earlier one. A day it doesn't fit is left out.
 */
export function placesFor(
  idea: Activity,
  plans: Activity[],
  trip: Pick<Trip, "start_date" | "end_date">,
  context: DayContext,
  /** The day and minute it is now, once the trip is under way. */
  now?: { day: string; minute: number },
): Fit[] {
  const minutes = lengthOf(idea);
  const usual = usualFor(idea);
  const place = pointOf(idea);
  const firm = plans.filter((plan) => plan.id !== idea.id && isFirm(plan));
  const found: { fit: Fit; away: number; busy: number }[] = [];

  for (const day of eachDay(trip.start_date, trip.end_date)) {
    if (now && day < now.day) continue;
    const earliest = now?.day === day ? now.minute : 0;
    const today = firm.filter((plan) => plan.day === day && !isStay(plan));
    const stays = firm.filter(
      (plan) =>
        isStay(plan) && plan.day <= day && day <= (plan.end_day ?? plan.day),
    );
    const away = outOfTheWay(place, [...today, ...stays]);
    const busy = today.length;
    if (!today.some((plan) => plan.start_time)) {
      if (earliest > usual.to) continue;
      found.push({
        fit: {
          day,
          start_time: null,
          place_at: Math.max(usual.from, earliest),
          minutes,
          words: busy === 0 ? "Nothing planned yet" : "No set times yet",
        },
        away,
        busy,
      });
      continue;
    }

    const open = outAndAbout(day, trip, firm);
    const from = Math.max(open.from, usual.from, earliest);
    const to = Math.min(open.to - minutes, usual.to);
    for (let at = Math.ceil(from / STEP) * STEP; at <= to; at += STEP) {
      const slot = {
        day,
        start_time: toClock(at),
        end_time: toClock(at + minutes),
        leave_at: null,
      };
      if (!sitsWell({ ...idea, ...slot }, firm, context)) continue;
      const free = freeStretches(day, firm, trip, context).find(
        (span) => span.from <= at && at < span.to,
      );
      found.push({
        fit: {
          day,
          start_time: slot.start_time,
          place_at: null,
          minutes,
          words: free
            ? `Free ${free.to >= NIGHT ? "" : "from "}${sayStretch(free)}`
            : `Fits at ${formatTime(slot.start_time)}`,
        },
        away,
        busy,
      });
      break;
    }
  }

  // Ten kilometres either way is the same outing.
  const outing = (km: number) => Math.round(km / 10);
  return found
    .sort(
      (a, b) =>
        outing(a.away) - outing(b.away) ||
        a.busy - b.busy ||
        a.fit.day.localeCompare(b.fit.day),
    )
    .map(({ fit }) => fit);
}
