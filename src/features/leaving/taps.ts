import type { LeavingChange } from "./change";
import { ANSWERS, type Answer, type LeavingDay } from "./check";
import { PLACE_KEYS, type Place } from "./places";
import { REACHED, type Reached, type Said } from "./steps";

/** The kinds of leaving, as they are sent. */
export const KINDS = ["start", "move", "home"] as const;

/** A place was looked at, a thing is in the bag, or packing to go home started. */
export type CheckTap = LeavingDay & { tripId: string } & (
    | { place: Place; looked: boolean }
    | { itemId: string; as: Answer }
    | { packingHome: boolean }
  );

/** How far they are with a plan on a day, or that being taken back. */
export type Reach = {
  day: string;
  planId: string;
  step: Reached;
  reached: boolean;
};
export type ReachTap = Reach & { tripId: string };

/**
 * One thing a tap at checkout says. A phone keeps it until the app has it, so
 * it says how things are now and not what changed.
 */
export type Tap = CheckTap | ReachTap;

export const isReach = (tap: Tap): tap is ReachTap => "step" in tap;

/** A change as what it says, by what it says it about. */
export function tapsOf(
  tripId: string,
  { day, kind }: LeavingDay,
  { looked = [], again = [], answers = [], packingHome }: LeavingChange,
): Record<string, CheckTap> {
  const on = { tripId, day, kind };
  const at = `${tripId} ${day}`;
  return Object.fromEntries<CheckTap>([
    ...again.map((place) => [
      `${at} ${place}`,
      { ...on, place, looked: false },
    ]),
    ...looked.map((place) => [
      `${at} ${place}`,
      { ...on, place, looked: true },
    ]),
    ...answers.map(({ id, as }) => [`${at} ${id}`, { ...on, itemId: id, as }]),
    ...(packingHome === undefined
      ? []
      : [[`${tripId} home`, { ...on, packingHome }]]),
  ] as [string, CheckTap][]);
}

export const reachOf = (
  tripId: string,
  { day, planId, step, reached }: Reach,
): Record<string, ReachTap> => ({
  [`${tripId} ${day} ${planId} ${step}`]: {
    tripId,
    day,
    planId,
    step,
    reached,
  },
});

/** What they said about the plans, with these over it. */
export function withReaches(said: Said[], reaches: Reach[]): Said[] {
  if (reaches.length === 0) return said;
  const same = (one: Said, { day, planId, step }: Reach) =>
    one.plan_id === planId && one.step === step && one.leave_on === day;
  return [
    ...said.filter((one) => !reaches.some((reach) => same(one, reach))),
    ...reaches
      .filter(({ reached }) => reached)
      .map(({ day, planId, step }) => ({
        leave_on: day,
        plan_id: planId,
        step,
      })),
  ];
}

/** The change that taps on one leaving make together. */
export function changeOf(taps: CheckTap[]): LeavingChange {
  const places = (looked: boolean) =>
    taps.flatMap((tap) =>
      "place" in tap && tap.looked === looked ? tap.place : [],
    );
  return {
    looked: places(true),
    again: places(false),
    answers: taps.flatMap((tap) =>
      "itemId" in tap ? { id: tap.itemId, as: tap.as } : [],
    ),
    packingHome: taps
      .flatMap((tap) => ("packingHome" in tap ? tap.packingHome : []))
      .at(-1),
  };
}

const oneOf = (all: readonly string[], value: unknown) =>
  typeof value === "string" && all.includes(value);

/** Whether something a phone kept, maybe by an older version, is a tap. */
export function isTap(value: unknown): value is Tap {
  if (typeof value !== "object" || value === null) return false;
  const tap = value as Record<string, unknown>;
  if (typeof tap.tripId !== "string" || typeof tap.day !== "string") {
    return false;
  }
  if ("step" in tap) {
    return (
      typeof tap.planId === "string" &&
      oneOf(REACHED, tap.step) &&
      typeof tap.reached === "boolean"
    );
  }
  return (
    oneOf(KINDS, tap.kind) &&
    ((oneOf(PLACE_KEYS, tap.place) && typeof tap.looked === "boolean") ||
      (typeof tap.itemId === "string" && oneOf(ANSWERS, tap.as)) ||
      typeof tap.packingHome === "boolean")
  );
}
