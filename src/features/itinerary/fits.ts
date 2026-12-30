/**
 * Where a plan fits. Answers two questions: what is the nearest time this
 * plan could move to, and where in the trip could something nobody has placed
 * yet go. Every answer passes the same rules
 * that look for mistakes, so moving a plan never trades one for another.
 */
import { kilometres, type Point, pointOf } from "@/features/travel/between";
import { departsBy } from "@/features/travel/spare";
import { origins, pointKey } from "@/features/travel/timing";
import type { Activity, Trip } from "@/lib/database.types";
import { daysBetween, eachDay, formatTime } from "@/lib/dates";
import { type DayContext, inOrder, pairProblem } from "./day-problems";
import { isMoment, planKind } from "./kinds";
import { endAlone, looseEnd } from "./loose-time";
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

/** Time with nothing in it. */
export type Free = Stretch & {
  /** Whether it starts or ends at a plan that names only a part of the day. */
  about: { from: boolean; to: boolean };
  /** Nothing else has any of the day. */
  allDay: boolean;
};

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
/** What is over by now was still the night before. */
const LAST_NIGHT = 4 * 60;
/** A meal moved farther than this is a different meal. */
const FAR_FOR_A_MEAL = 90;
const FAR = 240;
/** An opening shorter than this is a pause, not free time. */
const WORTH_NAMING = 120;

/** To get the last things and hand in the key. */
const LEAVING_A_ROOM = 30;

const label = (plan: Activity) => planKind(plan).label;

/** The last minutes in a room that has to be left this day. */
const leavingRooms = (day: string, plans: Activity[]): Stretch[] =>
  plans.flatMap((plan) => {
    if (!isStay(plan) || !isFirm(plan)) return [];
    if (plan.end_day !== day || !plan.end_time) return [];
    const to = toMinutes(plan.end_time);
    return [{ from: to - LEAVING_A_ROOM, to }];
  });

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

/** About what a plan takes that has a part of the day and no hour. */
type Loose = Stretch & { isEndKnown: boolean };

const looseSpan = (plan: Activity): Loose | null => {
  const to = looseEnd(plan);
  if (to === null || plan.place_at === null) return null;
  return { from: plan.place_at, to, isEndKnown: endAlone(plan) !== null };
};

/** What the plans for a part of this day take of it. */
const looseSpans = (day: string, plans: Activity[]): Loose[] =>
  plans.flatMap((plan) => {
    if (plan.day !== day || !isFirm(plan) || isStay(plan)) return [];
    return looseSpan(plan) ?? [];
  });

/** True when somebody would be out while a room has to be left. */
function missesCheckOut(plan: Activity, plans: Activity[]): boolean {
  // Setting off for home is what they leave the room for.
  if (plan.category === "travel" || isStay(plan) || isMoment(plan))
    return false;
  const span = spanOf(plan, true);
  if (!span) return false;
  const midnight = dayStart(plan.day);
  const from = span.start - midnight;
  const to = (span.end ?? span.start) - midnight;
  return leavingRooms(plan.day, plans).some(
    (room) => from < room.to && to > room.from,
  );
}

/** True when a plan would sit well with every other plan. */
export function sitsWell(
  plan: Activity,
  plans: Activity[],
  context: DayContext,
): boolean {
  if (missesCheckOut(plan, plans)) return false;
  return timedAround(plan.day, plans).every(
    (other) =>
      other.id === plan.id ||
      !pairProblem(...inOrder(plan, other, context), context, true),
  );
}

/**
 * The journeys of a day in order. One may only say that it is in the
 * afternoon, and one with an hour may not say when it gets in.
 */
function journeysOn(day: string, plans: Activity[]) {
  return plans
    .flatMap((plan) => {
      if (plan.day !== day || !isFirm(plan) || plan.category !== "travel") {
        return [];
      }
      const loose = looseSpan(plan);
      if (loose) return { plan, from: loose.from, to: loose.to };
      if (!plan.start_time) return [];
      const end = spanOf(plan)?.end;
      const to = end ? end - dayStart(day) : null;
      return { plan, from: toMinutes(plan.start_time), to };
    })
    .sort((a, b) => a.from - b.from);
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
  const journeys = journeysOn(day, plans);
  if (day === trip.start_date) {
    const arrives = journeys[0]?.to;
    if (arrives) {
      from = Math.max(from, arrives);
    } else {
      // How they get there is not in the plan, so the day starts with the
      // first thing that is.
      const known = today.map((plan) => toMinutes(plan.start_time as string));
      if (known.length > 0) from = Math.max(from, Math.min(...known));
    }
  }
  if (day === trip.end_date) {
    const home = journeys.findLast(({ plan }) => goesHome(plan));
    if (home) to = Math.min(to, home.from);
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
 * The start times a plan can't be moved past, because the order says who
 * brings whom: a ride home from the slopes never goes before the skiing. That
 * is every plan of the day for a journey, and for any other plan the ride
 * that sets off from it and the one that takes them there.
 */
function heldBy(
  plan: Activity,
  others: Activity[],
  { apart }: DayContext,
): number[] {
  const start = plan.start_time as string;
  const today = others.filter(
    (other) =>
      other.day === plan.day &&
      other.start_time !== null &&
      isFirm(other) &&
      !isStay(other) &&
      !apart(plan, other),
  );
  const from = origins([plan, ...others], null, apart);
  const at = pointOf(plan);
  const takesThemThere = (ride: Activity) => {
    const end = departsBy(ride) ? null : pointOf(ride);
    const isBefore = (ride.start_time as string) < start;
    return at && end && isBefore && pointKey(at) === pointKey(end);
  };
  return today
    .filter(
      (other) =>
        plan.category === "travel" ||
        (other.category === "travel" &&
          (from.get(other.id)?.id === plan.id || takesThemThere(other))),
    )
    .map((other) => toMinutes(other.start_time as string));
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
  const held = heldBy(plan, others, context);
  const starts: number[] = [];
  for (let at = 0; at < DAY_MINUTES; at += STEP) {
    if (at === now || at < from || at > latest) continue;
    if (held.some((one) => one !== now && one < now !== one < at)) continue;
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
 * getting ready for it are taken out. A plan for the afternoon takes about
 * that. Pauses under two hours are left out.
 */
export function freeStretches(
  day: string,
  plans: Activity[],
  trip: Pick<Trip, "start_date" | "end_date">,
  { timings }: Pick<DayContext, "timings">,
): Free[] {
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
    .concat(leavingRooms(day, plans))
    .map((span) => ({ ...span, about: { from: false, to: false } }))
    .concat(
      looseSpans(day, plans).map(({ from, to, isEndKnown }) => ({
        from,
        to,
        about: { from: true, to: !isEndKnown },
      })),
    )
    .filter((span) => span.to >= 0 && span.from < DAY_MINUTES)
    .sort((a, b) => a.from - b.from);
  const allDay = !taken.some((span) => span.to > LAST_NIGHT);

  const free: Free[] = [];
  let at = { minute: bounds.from, isAbout: false };
  const add = (until: number, isAbout: boolean) => {
    const to = Math.min(until, bounds.to);
    if (to - at.minute < WORTH_NAMING) return;
    const about = { from: at.isAbout, to: isAbout && until <= bounds.to };
    free.push({ from: at.minute, to, about, allDay });
  };
  for (const span of taken) {
    add(span.from, span.about.from);
    if (span.to >= at.minute) at = { minute: span.to, isAbout: span.about.to };
  }
  add(bounds.to, false);
  return free;
}

/** "2 PM to 6:30 PM", "from 7 PM" when nothing comes after, or "all day". */
export function sayFree({ from, to, about, allDay }: Free): string {
  if (allDay && from <= MORNING && to >= NIGHT) return "all day";
  const say = (at: number, isAbout: boolean) =>
    `${isAbout ? "about " : ""}${formatTime(toClock(at))}`;
  const start = say(from, about.from);
  return to >= NIGHT ? `from ${start}` : `${start} to ${say(to, about.to)}`;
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
    const loose = looseSpans(day, firm);
    const from = Math.max(open.from, usual.from, earliest);
    const to = Math.min(open.to - minutes, usual.to);
    for (let at = Math.ceil(from / STEP) * STEP; at <= to; at += STEP) {
      const slot = {
        day,
        start_time: toClock(at),
        end_time: toClock(at + minutes),
        leave_at: null,
      };
      if (loose.some((span) => at < span.to && at + minutes > span.from)) {
        continue;
      }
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
            ? `Free ${free.to >= NIGHT ? "" : "from "}${sayFree(free)}`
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
