import { byTime } from "@/features/itinerary/days";
import { isMoment, isReturn, isTimeIn } from "@/features/itinerary/kinds";
import { looseEnd } from "@/features/itinerary/loose-time";
import type { Said } from "@/features/leaving/steps";
import { arrivesAt, hourOf } from "@/features/travel/arrival";
import { rideTimes } from "@/features/travel/rides";
import {
  isTheJourney,
  ownGetReady,
  type PlanTiming,
} from "@/features/travel/timing";
import { addMinutes, type Stamp, stampAt } from "@/lib/clock";
import type { Activity, Trip } from "@/lib/database.types";
import { addDays } from "@/lib/dates";

/**
 * Where someone is in their day. The clock moves it on by itself, so nothing
 * has to be tapped. What they did say, such as "checked in", counts for more.
 */
export type Step =
  /** The trip has not begun, and it is not the evening before. */
  | "before"
  /** Nothing is left to go to today, and `next` is tomorrow's first plan. */
  | "evening-before"
  /** Something is still to come, and it is not time for it yet. */
  | "free"
  /** Time to get ready for `next`. */
  | "get-ready"
  /** Time to set off for `next`: from just before to just after. */
  | "leave"
  /** Set off for `next`, or on the train, flight or drive in `on`. */
  | "on-the-way"
  /** At what is in `on`. */
  | "there"
  /** Nothing is left today. */
  | "done"
  /** The trip is over. */
  | "after";

/** Something that is on now. */
export type On = {
  plan: Activity;
  /**
   * Its end. Without an end time: two hours on, or when the next plan starts.
   * A ride is over when its road is behind them.
   */
  until: Stamp;
  /** It has no end time, so `until` is a guess. */
  isGuess: boolean;
};

/** Something to be at, with the times that lead up to it. */
export type Ahead = {
  plan: Activity;
  /** It is this stay's check-out, not its check-in. */
  isCheckOut: boolean;
  /** When it starts, or when to be out. */
  at: Stamp;
  /** When to start getting ready. */
  readyAt: Stamp | null;
  /** When to set off. Null when nobody knows how long it takes to get there. */
  leaveAt: Stamp | null;
  /** The journey there, where something is known about it. */
  timing: PlanTiming | null;
};

export type Where = {
  step: Step;
  /** What is on now, the one that began last first. */
  on: On[];
  /** The next thing to be at: today's, or in the evening tomorrow's first. */
  next: Ahead | null;
  /** What follows `next` on the same day. */
  later: Ahead[];
  /**
   * Today's plans with no hour, only a part of the day. They stand apart from
   * `on` and `next`, because nobody can be late for "the afternoon": no time
   * is made up for them, and nothing says when to leave.
   */
  loose: {
    /** Those whose part of the day it is, the latest first. */
    on: On[];
    /** The first still to come, as long as it is before `next`. */
    next: Activity | null;
  };
  /** Today's plans for no time at all, in the order of the day. */
  anytime: Activity[];
};

export type DayFacts = {
  trip: Pick<Trip, "start_date" | "end_date">;
  /**
   * The trip's plans. For one person's day, only the ones they go to: two
   * people can be at different things at the same time.
   */
  plans: Activity[];
  /** From `getPlanTimings`. */
  timings: ReadonlyMap<string, PlanTiming>;
};

/** From here on, with nothing left to go to, the day is about tomorrow. */
export const EVENING = "18:00";
/** "Time to leave" shows this long before it is, and stays this long after. */
const LEAVE_SOON = 10;
const LEAVE_GRACE = 5;
/** How long a plan without an end time is taken to last, at the most. */
const USUAL_LENGTH = 120;

const isGoing = (plan: Activity) =>
  plan.status !== "idea" && plan.status !== "skipped" && plan.status !== "done";

/**
 * The times that lead up to a plan. They come from the same timings every
 * page shows, and from a "Get ready" the traveller put in the day themselves.
 */
export function aheadOf(
  plan: Activity,
  /** When it starts, or gets in. */
  hour: string,
  plans: Activity[],
  timings: DayFacts["timings"],
): Ahead {
  const at = stampAt(plan.day, hour);
  const timing = timings.get(plan.id) ?? null;
  const readyAt =
    timing?.getReadyBy ?? ownGetReady(plan, plans)?.start_time ?? null;
  return {
    plan,
    isCheckOut: false,
    at,
    readyAt: readyAt && stampAt(plan.day, readyAt),
    leaveAt: timing?.leaveBy
      ? stampAt(plan.day, timing.leaveBy)
      : // "Drive to the coast" at ten sets off at ten.
        isTheJourney(plan)
        ? at
        : null,
    timing,
  };
}

const inOrder = (a: Ahead, b: Ahead) => a.at.localeCompare(b.at);

/** A way back, and not the journey home, which takes hours of its own. */
const isOnlyBack = (plan: Activity) => isReturn(plan) && !isTheJourney(plan);

/** Everything with a time on one day, check-outs included, in time order. */
function timesOn(day: string, plans: Activity[], timings: DayFacts["timings"]) {
  const starts = plans
    .filter((plan) => plan.day === day && isGoing(plan))
    .flatMap((plan) => {
      const hour = hourOf(plan);
      return hour ? aheadOf(plan, hour, plans, timings) : [];
    });
  const checkOuts = plans.flatMap((plan): Ahead[] => {
    const isStay = plan.category === "lodging" && plan.end_day === day;
    if (!isStay || !plan.end_time) return [];
    if (plan.status === "idea" || plan.status === "skipped") return [];
    const at = stampAt(day, plan.end_time);
    // Whoever took the early train has left the room by then.
    const lastTrip = starts
      .filter((start) => start.plan.category === "travel" && start.at < at)
      .sort(inOrder)
      .at(-1);
    if (lastTrip && !isOnlyBack(lastTrip.plan)) return [];
    return [
      {
        plan,
        isCheckOut: true,
        at,
        readyAt: null,
        leaveAt: null,
        timing: null,
      },
    ];
  });
  return [...starts, ...checkOuts].sort(inOrder);
}

/** Waking up, getting ready and packing are not places to be at. */
const isPlace = ({ plan }: Ahead) => !isTimeIn(plan);

/**
 * The first thing to be at on a day: what the evening before is about, and
 * what a reminder on that evening is for.
 */
export function firstOf(
  day: string,
  plans: Activity[],
  timings: DayFacts["timings"],
): Ahead | null {
  const times = timesOn(day, plans, timings);
  return times.find(isPlace) ?? times[0] ?? null;
}

/** Good enough to know when a ride is over, without looking up its road. */
const NO_ROADS: ReadonlyMap<string, number> = new Map();

/** How long a ride that is a plan itself takes: as said, or by its distance. */
const rideOf = (plan: Activity, plans: Activity[]) =>
  isTheJourney(plan)
    ? (plan.travel_minutes ?? rideTimes(plans, NO_ROADS).get(plan.id)?.minutes)
    : undefined;

/** When a plan that has begun is over: as it was given, or as is usual. */
function endOf(
  { plan, at }: Ahead,
  dayTimes: Ahead[],
  plans: Activity[],
): Omit<On, "plan"> {
  if (plan.end_time) {
    // An end before the start is after midnight.
    const isPastMidnight = plan.end_time < (plan.start_time ?? "");
    const day = isPastMidnight ? addDays(plan.day, 1) : plan.day;
    return { until: stampAt(day, plan.end_time), isGuess: false };
  }
  const until = addMinutes(at, rideOf(plan, plans) ?? USUAL_LENGTH);
  const following = dayTimes.find((other) => other.at > at)?.at;
  return {
    until: following && following < until ? following : until,
    isGuess: true,
  };
}

/** Whether a plan lasts: checking in, arriving and coming back do not. */
const lasts = ({ plan, isCheckOut }: Ahead) =>
  !isCheckOut && !isMoment(plan) && !isOnlyBack(plan) && !arrivesAt(plan);

/** The first day with anything on it and the last: a trip can start early. */
function reachOf({ trip, plans }: DayFacts) {
  const planned = plans
    .filter((plan) => plan.status !== "idea" && plan.status !== "skipped")
    .flatMap((plan) => [plan.day, plan.end_day ?? plan.day]);
  const days = [trip.start_date, trip.end_date, ...planned].sort();
  return { first: days[0], last: days[days.length - 1] };
}

/** How close someone is to going to the next thing, or null when not yet. */
function stepTo({ readyAt, leaveAt }: Ahead, now: Stamp): Step | null {
  if (leaveAt && now >= addMinutes(leaveAt, LEAVE_GRACE)) return "on-the-way";
  if (leaveAt && now >= addMinutes(leaveAt, -LEAVE_SOON)) return "leave";
  return readyAt && now >= readyAt ? "get-ready" : null;
}

/** Whether they said so: that they are there, checked in, or checked out. */
const reachedIn =
  (said: Said[]) =>
  ({ plan, isCheckOut, at }: Ahead) => {
    const stay = isCheckOut ? "check-out" : "check-in";
    const step = plan.category === "lodging" ? stay : "here";
    return said.some(
      (one) =>
        one.step === step &&
        one.leave_on === at.slice(0, 10) &&
        // Two rooms are one answer.
        (step !== "here" || one.plan_id === plan.id),
    );
  };

/**
 * The plans of today that only have a part of the day. "Skiing, Morning" is
 * on for as long as the morning is, to come before it and behind them after.
 */
function looseOn(now: Stamp, plans: Activity[], next: Ahead | null) {
  const today = now.slice(0, 10);
  const at = (minutes: number) => addMinutes(`${today}T00:00`, minutes);
  const loose = plans
    .filter((plan) => plan.day === today && isGoing(plan) && !hourOf(plan))
    .sort(byTime)
    .flatMap((plan) => {
      const { place_at: from } = plan;
      const until = looseEnd(plan);
      if (typeof from !== "number" || until === null) return [];
      return [{ plan, from: at(from), until: at(until) }];
    });
  const isNext = next?.at.startsWith(today) ? next.at : null;
  return {
    on: loose
      .filter(({ from, until }) => from <= now && now < until)
      .filter(({ plan }) => !isMoment(plan) && !isReturn(plan))
      .map(({ plan, until }): On => ({ plan, until, isGuess: true }))
      .reverse(),
    next:
      loose.find(
        ({ plan, from }) =>
          from > now && !isTimeIn(plan) && (!isNext || from < isNext),
      )?.plan ?? null,
  };
}

/**
 * The one answer to where we are in the day: what is on, what is next, and
 * whether it is time to get ready or to leave. The day page, running late,
 * leaving a place and reminders all ask it, so they never disagree.
 */
export function whereInDay({
  now,
  said = [],
  ...facts
}: DayFacts & {
  now: Stamp;
  /** What was said on the way, from `useSaid`. */
  said?: Said[];
}): Where {
  const { plans, timings } = facts;
  const today = now.slice(0, 10);
  const tomorrow = addDays(today, 1);
  const { first, last } = reachOf(facts);

  const times = timesOn(today, plans, timings);
  const lastNight = timesOn(addDays(today, -1), plans, timings);
  const isReached = reachedIn(said);
  const reached = [...lastNight, ...times].filter(
    (one) => isReached(one) && !one.isCheckOut,
  );
  // Whoever is there is off the train, whatever its timetable says.
  const isRidden = ({ plan, at }: Ahead) =>
    plan.category === "travel" && reached.some((one) => one.at >= at);
  const on = [lastNight, times]
    .flatMap((dayTimes) =>
      dayTimes
        .filter((one) => lasts(one) && !isRidden(one))
        .filter((one) => one.at <= now || isReached(one))
        .map((one) => ({
          plan: one.plan,
          at: one.at,
          ...endOf(one, dayTimes, plans),
        })),
    )
    .filter(({ until }) => until > now)
    .sort((a, b) => b.at.localeCompare(a.at))
    .map(({ at, ...one }) => one);

  const toCome = times.filter((one) => one.at > now && !isReached(one));
  const place = toCome.find(isPlace);
  const anytime = plans
    .filter((plan) => plan.day === today && isGoing(plan) && !hourOf(plan))
    .filter(({ place_at }) => typeof place_at !== "number")
    .sort(byTime);
  const loose = looseOn(now, plans, place ?? toCome[0] ?? null);
  const answer = (
    step: Step,
    next: Ahead | null = null,
    day = toCome,
  ): Where => ({
    step,
    on,
    next,
    later: next ? day.filter(({ at }) => at > next.at) : [],
    loose,
    anytime,
  });

  const ride = on.find(({ plan }) => plan.category === "travel");
  // Nobody can set off for dinner from a train that is still going.
  if (ride && !ride.isGuess) return answer("on-the-way", place ?? toCome[0]);
  const going = place && stepTo(place, now);
  // Once it is time to go there, "the afternoon" is no longer in between.
  if (going) {
    return { ...answer(going, place), loose: { on: [], next: null } };
  }
  if (on.length > 0) {
    return answer(ride ? "on-the-way" : "there", place ?? toCome[0]);
  }
  if (place) return answer("free", place);
  const isTripTomorrow = first <= tomorrow && tomorrow <= last;
  if (now.slice(11) >= EVENING && isTripTomorrow) {
    return answer(
      "evening-before",
      firstOf(tomorrow, plans, timings),
      timesOn(tomorrow, plans, timings),
    );
  }
  if (today < first) return answer("before");
  if (today > last) return answer("after");
  const isLoose = loose.next !== null || loose.on.length > 0;
  if (toCome.length > 0 || anytime.length > 0 || isLoose) {
    return answer("free", toCome[0]);
  }
  return answer("done");
}
