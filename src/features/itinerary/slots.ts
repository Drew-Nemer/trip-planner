/**
 * When a plan happens, as numbers that can be compared and moved. Shared by
 * the checks that look for mistakes and by the ones that find a better time,
 * so that both mean the same thing by "at the same time".
 */
import { isArrival } from "@/features/travel/arrival";
import { modeOf, TRAVEL_MODES } from "@/features/travel/modes";
import type { Activity, TravelMode } from "@/lib/database.types";
import { daysBetween } from "@/lib/dates";
import { isMoment, isTimeIn } from "./kinds";
import { usualFor } from "./usual";

/** The part of a plan that says when it is. */
export type PlanSlot = Pick<
  Activity,
  "day" | "start_time" | "end_time" | "leave_at"
>;

/** From one minute to another. The end is null when nobody has said. */
export type Span = { start: number; end: number | null };

export const DAY_MINUTES = 24 * 60;
/** Longer than this overnight and the times were more likely typed wrong. */
const LONGEST_NIGHT = 8 * 60;
const FIRST_DAY = "2000-01-01";

export function toMinutes(clock: string): number {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

/** "17:05". Minutes past midnight come round to the next morning. */
export function toClock(minutes: number): string {
  const within = ((minutes % DAY_MINUTES) + DAY_MINUTES) % DAY_MINUTES;
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${pad(Math.floor(within / 60))}:${pad(within % 60)}`;
}

/** The minute a day starts, on one count that runs through the whole trip. */
export function dayStart(day: string): number {
  return daysBetween(FIRST_DAY, day) * DAY_MINUTES;
}

export function isStay(plan: Pick<Activity, "category">): boolean {
  return plan.category === "lodging";
}

/** True for a plan that is going ahead: not a maybe, and not skipped. */
export function isFirm(plan: Pick<Activity, "status">): boolean {
  return plan.status !== "idea" && plan.status !== "skipped";
}

/**
 * How long a plan runs past midnight, when its end is earlier on the clock
 * than its start. Null when it ends the same day.
 */
function overnight(plan: PlanSlot): number | null {
  if (!plan.start_time || !plan.end_time) return null;
  const length = toMinutes(plan.end_time) - toMinutes(plan.start_time);
  return length < 0 ? length + DAY_MINUTES : null;
}

/**
 * True when a plan ends before it starts and running past midnight does not
 * explain it: skiing from 1 PM to 11 AM. A night train or a night's sleep does.
 */
export function endsBeforeItStarts(plan: Activity): boolean {
  if (isStay(plan) || plan.category === "travel" || isTimeIn(plan)) {
    return false;
  }
  const length = overnight(plan);
  return length !== null && length > LONGEST_NIGHT;
}

/**
 * When a plan is on, counted through the whole trip. Null without a start
 * time, and for a stay, whose two times are a check-in and a check-out. With
 * `assume`, a plan with no end is given the length its kind usually has.
 */
export function spanOf(plan: Activity, assume = false): Span | null {
  if (!plan.start_time || isStay(plan)) return null;
  const start = dayStart(plan.day) + toMinutes(plan.start_time);
  const stated =
    plan.end_time && !endsBeforeItStarts(plan)
      ? (overnight(plan) ??
        toMinutes(plan.end_time) - toMinutes(plan.start_time))
      : 0;
  if (stated > 0) return { start, end: start + stated };
  if (!assume) return { start, end: null };
  const isOver = isMoment(plan) || isArrival(plan);
  return { start, end: start + (isOver ? 0 : usualFor(plan).minutes) };
}

/** How long a plan takes: what it says, or else what its kind usually takes. */
export function lengthOf(plan: Activity): number {
  const span = spanOf(
    { ...plan, start_time: plan.start_time ?? "12:00" },
    true,
  );
  return span?.end ? span.end - span.start : 0;
}

/** How a plan is reached, or how a journey goes: "Bus to town" is a bus. */
function goesBy(plan: Activity, tripMode: TravelMode): TravelMode {
  const own = plan.category === "travel" ? modeOf(plan) : plan.travel_mode;
  return own ?? tripMode;
}

/** True for a journey that leaves at its own time: a train, not a car. */
export function runsToTimetable(plan: Activity, tripMode: TravelMode): boolean {
  return (
    plan.category === "travel" && !TRAVEL_MODES[goesBy(plan, tripMode)].ownPace
  );
}

/**
 * True for a plan the app never offers to move: a check-in, a booking, and
 * anything that leaves by a timetable.
 */
export function isFixed(plan: Activity, tripMode: TravelMode): boolean {
  if (isStay(plan) || plan.status === "booked" || plan.status === "done") {
    return true;
  }
  const { ownPace } = TRAVEL_MODES[goesBy(plan, tripMode)];
  return !ownPace && (plan.category === "travel" || plan.leave_at !== null);
}

export function slotOf(plan: PlanSlot): PlanSlot {
  return {
    day: plan.day,
    start_time: plan.start_time,
    end_time: plan.end_time,
    leave_at: plan.leave_at,
  };
}

/**
 * The same plan, starting this many minutes later (or earlier, below zero).
 * Null when that would carry its start into another day.
 */
export function shifted(slot: PlanSlot, by: number): PlanSlot | null {
  if (!slot.start_time) return null;
  const start = toMinutes(slot.start_time) + by;
  if (start < 0 || start >= DAY_MINUTES) return null;
  const move = (clock: string | null) =>
    clock === null ? null : toClock(toMinutes(clock) + by);
  return {
    day: slot.day,
    start_time: toClock(start),
    end_time: move(slot.end_time),
    leave_at: move(slot.leave_at),
  };
}
