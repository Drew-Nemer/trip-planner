import { arrivesAt } from "@/features/travel/arrival";
import { travelModeIn } from "@/features/travel/modes";
import { addMinutes, type Stamp, stampAt } from "@/lib/clock";
import type { Activity, LeavingTick, TravelMode } from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import type { Leaving } from "./leavings";

/** The points of a journey someone can say they have reached, in order. */
export const STEPS = {
  airport: { button: "At the airport", reached: "At the airport" },
  security: { button: "Through security", reached: "Through security" },
  board: { button: "On board", reached: "On board" },
  here: { button: "We’re here", reached: "You’re there" },
} as const;

export type Step = keyof typeof STEPS;

/** All that can be said about a plan: how far they are, or in or out of a stay. */
export const REACHED = [
  "airport",
  "security",
  "board",
  "here",
  "check-in",
  "check-out",
] as const;
export type Reached = (typeof REACHED)[number];

const BY_MODE: Partial<Record<TravelMode, Step[]>> = {
  plane: ["airport", "security", "board", "here"],
  train: ["board", "here"],
  bus: ["board", "here"],
  shuttle: ["board", "here"],
  ferry: ["board", "here"],
};

/** Something about a plan that someone said, on the day it was about. */
export type Said = Pick<LeavingTick, "plan_id" | "step" | "leave_on">;

type Journey = Pick<
  Activity,
  | "id"
  | "day"
  | "title"
  | "category"
  | "start_time"
  | "end_time"
  | "travel_mode"
> &
  Partial<Pick<Activity, "travel_minutes">>;

/** The points a journey has, by how it is made. */
export function stepsOf(plan: Pick<Journey, "title" | "travel_mode">): Step[] {
  const mode = travelModeIn(plan.title) ?? plan.travel_mode;
  return (mode && BY_MODE[mode]) ?? ["here"];
}

/** With no arrival time, a journey is taken to be over after this long. */
const LONG_ENOUGH = 4 * 60;

/** When a journey should be over, or null when it has no time at all. */
export function arrivalOf(plan: Omit<Journey, "id">): Stamp | null {
  const { day, start_time: starts, end_time: ends, travel_minutes } = plan;
  const getsIn = arrivesAt(plan);
  if (getsIn) return stampAt(day, getsIn);
  if (!starts) return null;
  const from = stampAt(day, starts);
  if (!ends) return addMinutes(from, travel_minutes ?? LONG_ENOUGH);
  // An end before the start is after midnight.
  return stampAt(ends < starts ? addDays(day, 1) : day, ends);
}

/**
 * How far along a journey they are, and the one thing left to say. Nobody has
 * to say anything: once it has left they are on board, and once it is over
 * they are there, by the clock.
 */
export function stepNow(
  plan: Journey,
  ticks: Said[],
  now: Stamp,
): { reached: Step | null; next: Step | null } {
  const steps = stepsOf(plan);
  const said = ticks
    .filter((tick) => tick.plan_id === plan.id)
    .map((tick) => steps.indexOf(tick.step as Step));
  const at = Math.max(-1, ...said, byClock(plan, steps, now));
  return { reached: steps[at] ?? null, next: steps[at + 1] ?? null };
}

/**
 * Whether the time to be out is really when a train or flight leaves, because
 * nothing says when to leave for it. It is no time to walk out of the door.
 */
export function isDeparture(
  { by, checkOut, ride }: Pick<Leaving, "by" | "checkOut" | "ride">,
  plan: Journey,
): boolean {
  return (
    by !== null &&
    by === ride?.startTime &&
    by !== ride.leaveBy &&
    by !== checkOut &&
    stepsOf(plan)[0] !== "here"
  );
}

/**
 * Whether they have set off: the time to be out has come, or someone has said
 * how far they are. Until then the steps would only be in the way. When a
 * train or flight has no such time, being all packed is what sets them off.
 */
export function hasSetOff(
  leaving: Pick<Leaving, "day" | "by" | "checkOut" | "ride">,
  plan: Journey,
  said: Said[],
  now: Stamp,
): boolean {
  const { day, by } = leaving;
  if (now.slice(0, 10) !== day) return false;
  return (
    by === null ||
    isDeparture(leaving, plan) ||
    now.slice(11, 16) >= by ||
    said.some((one) => one.plan_id === plan.id)
  );
}

function byClock(plan: Journey, steps: Step[], now: Stamp): number {
  const arrives = arrivalOf(plan);
  if (!arrives) return now.slice(0, 10) > plan.day ? steps.length - 1 : -1;
  if (now >= arrives) return steps.length - 1;
  return plan.start_time && now >= stampAt(plan.day, plan.start_time)
    ? steps.indexOf("board")
    : -1;
}
