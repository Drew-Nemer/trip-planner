import { travelModeIn } from "@/features/travel/modes";
import type { Stamp } from "@/lib/clock";
import type { Activity, LeavingTick, TravelMode } from "@/lib/database.types";
import type { Leaving } from "./leavings";

/** The points of a journey someone can say they have reached, in order. */
export const STEPS = {
  airport: { button: "At the airport", reached: "At the airport" },
  security: { button: "Through security", reached: "Through security" },
  board: { button: "On board", reached: "On board" },
  here: { button: "We’re here", reached: "You’re there" },
} as const;

export type Step = keyof typeof STEPS;
export const STEP_KEYS = Object.keys(STEPS) as [Step, ...Step[]];

const BY_MODE: Partial<Record<TravelMode, Step[]>> = {
  plane: ["airport", "security", "board", "here"],
  train: ["board", "here"],
  bus: ["board", "here"],
  shuttle: ["board", "here"],
  ferry: ["board", "here"],
};

/** A point of a journey that someone said they had reached. */
export type Said = Pick<LeavingTick, "plan_id" | "step">;

type Journey = Pick<
  Activity,
  "id" | "day" | "title" | "start_time" | "end_time" | "travel_mode"
>;

/** The points a journey has, by how it is made. */
export function stepsOf(plan: Pick<Journey, "title" | "travel_mode">): Step[] {
  const mode = travelModeIn(plan.title) ?? plan.travel_mode;
  return (mode && BY_MODE[mode]) ?? ["here"];
}

/** With no arrival time, a journey is taken to be over after this long. */
const LONG_ENOUGH = 4 * 60;

const minutesOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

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
  const last = steps.length - 1;
  const today = now.slice(0, 10);
  if (today !== plan.day) return today > plan.day ? last : -1;
  if (!plan.start_time) return -1;
  const time = minutesOf(now.slice(11, 16));
  const leaves = minutesOf(plan.start_time);
  const ends = plan.end_time ? minutesOf(plan.end_time) : leaves + LONG_ENOUGH;
  // One that arrives after midnight is not over today.
  if (ends >= leaves && time >= ends) return last;
  return time >= leaves ? steps.indexOf("board") : -1;
}
