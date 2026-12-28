import type { ActivityStatus } from "@/lib/database.types";
import { daysBetween } from "@/lib/dates";

/** A plan with no end time is taken to last this long, or until the next one starts. */
const USUAL_LENGTH = 120;
const DAY = 24 * 60;

export type Timed = {
  status: ActivityStatus;
  /** "HH:MM" or "HH:MM:SS" */
  start_time: string | null;
  end_time: string | null;
};

/** One day's plans, sorted by where they stand against the clock. */
export type DaySplit<T> = {
  /** Over, or ticked off. Shown quietly: nothing here ever asks what happened. */
  earlier: T[];
  /** Under way. */
  now: T[];
  /** The first one still ahead. */
  next: T | null;
  later: T[];
  /** Planned for the day with no time set. */
  anytime: T[];
  /** Ideas nobody has decided on. */
  maybes: T[];
};

export function toMinutes(clock: string): number {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

/**
 * Sorts a day's plans into what is over, what is on, what is next and what
 * comes later, by the time alone. Nobody is asked to mark anything as done:
 * a plan is over once its time has passed.
 */
export function splitDay<T extends Timed>(
  plans: T[],
  nowMinutes: number,
): DaySplit<T> {
  const firm = plans.filter(
    (plan) => plan.status !== "skipped" && plan.status !== "idea",
  );
  const timed = firm
    .filter((plan) => plan.start_time !== null)
    .sort(
      (a, b) =>
        toMinutes(a.start_time as string) - toMinutes(b.start_time as string),
    );
  const untimed = firm.filter((plan) => plan.start_time === null);

  const split: DaySplit<T> = {
    earlier: untimed.filter((plan) => plan.status === "done"),
    now: [],
    next: null,
    later: [],
    anytime: untimed.filter((plan) => plan.status !== "done"),
    maybes: plans.filter((plan) => plan.status === "idea"),
  };

  timed.forEach((plan, index) => {
    const start = toMinutes(plan.start_time as string);
    const following = timed
      .slice(index + 1)
      .map((other) => toMinutes(other.start_time as string))
      .find((otherStart) => otherStart > start);
    let end = plan.end_time
      ? toMinutes(plan.end_time)
      : Math.min(start + USUAL_LENGTH, following ?? Number.POSITIVE_INFINITY);
    // "10 PM to 1 AM" ends after midnight.
    if (end <= start) end += DAY;

    if (plan.status === "done" || end <= nowMinutes) split.earlier.push(plan);
    else if (start <= nowMinutes) split.now.push(plan);
    else if (!split.next) split.next = plan;
    else split.later.push(plan);
  });

  return split;
}

/** "in 12 min", "in 1 hr 20 min", or "now" once the time has come. */
export function formatCountdown(minutes: number): string {
  if (minutes <= 0) return "now";
  if (minutes < 60) return `in ${minutes} min`;
  const rest = minutes % 60;
  return `in ${Math.floor(minutes / 60)} hr${rest ? ` ${rest} min` : ""}`;
}

/**
 * What to say about setting off for a plan that has not started: how long
 * until it is time to leave, or that it is time.
 */
export function leaveCue(
  leaveBy: string | null,
  nowMinutes: number,
): string | null {
  if (!leaveBy) return null;
  const wait = toMinutes(leaveBy) - nowMinutes;
  return wait > 0 ? `Leave ${formatCountdown(wait)}` : "Time to leave";
}

export type Stage =
  | { phase: "before"; daysAway: number }
  | { phase: "during"; dayNumber: number; length: number; lastDay: boolean }
  | { phase: "after" };

/** Where a trip stands against today's date. */
export function tripStage(start: string, end: string, today: string): Stage {
  if (today < start) {
    return { phase: "before", daysAway: daysBetween(today, start) };
  }
  if (today > end) return { phase: "after" };
  return {
    phase: "during",
    dayNumber: daysBetween(start, today) + 1,
    length: daysBetween(start, end) + 1,
    lastDay: today === end,
  };
}
