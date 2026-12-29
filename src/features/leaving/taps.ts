import type { LeavingChange } from "./change";
import { ANSWERS, type Answer, type LeavingDay } from "./check";
import { PLACE_KEYS, type Place } from "./places";
import { type Said, STEP_KEYS, type Step } from "./steps";

/** The kinds of leaving, as they are sent. */
export const KINDS = ["start", "move", "home"] as const;

/**
 * One thing a tap at checkout says: a place was looked at, a thing is in the
 * bag, packing to go home has started, or how far along the journey they are.
 * A phone keeps it until the app has it, so it says how things are now and not
 * what changed.
 */
export type Tap = LeavingDay & { tripId: string } & (
    | { place: Place; looked: boolean }
    | { itemId: string; as: Answer }
    | { packingHome: boolean }
    | Reach
  );

/** A step of a journey that was reached, or that being taken back. */
export type Reach = { planId: string; step: Step; reached: boolean };

/** A change as what it says, by what it says it about. */
export function tapsOf(
  tripId: string,
  { day, kind }: LeavingDay,
  { looked = [], again = [], answers = [], packingHome }: LeavingChange,
): Record<string, Tap> {
  const on = { tripId, day, kind };
  const at = `${tripId} ${day}`;
  return Object.fromEntries<Tap>([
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
  ] as [string, Tap][]);
}

export const reachOf = (
  tripId: string,
  { day, kind }: LeavingDay,
  reach: Reach,
): Record<string, Tap> => ({
  [`${tripId} ${day} ${reach.planId} ${reach.step}`]: {
    tripId,
    day,
    kind,
    ...reach,
  },
});

/** The steps among some taps. */
export const reachesIn = (taps: Tap[]): Reach[] =>
  taps.flatMap((tap) =>
    "step" in tap
      ? { planId: tap.planId, step: tap.step, reached: tap.reached }
      : [],
  );

/** The steps they said they had reached, with these over it. */
export function withReaches(said: Said[], reaches: Reach[]): Said[] {
  const same = (one: Said, { planId, step }: Reach) =>
    one.plan_id === planId && one.step === step;
  return [
    ...said.filter((one) => !reaches.some((reach) => same(one, reach))),
    ...reaches
      .filter(({ reached }) => reached)
      .map(({ planId, step }) => ({ plan_id: planId, step })),
  ];
}

/** The change that taps on one leaving make together. */
export function changeOf(taps: Tap[]): LeavingChange {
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
  return (
    typeof tap.tripId === "string" &&
    typeof tap.day === "string" &&
    oneOf(KINDS, tap.kind) &&
    ((oneOf(PLACE_KEYS, tap.place) && typeof tap.looked === "boolean") ||
      (typeof tap.itemId === "string" && oneOf(ANSWERS, tap.as)) ||
      (typeof tap.planId === "string" &&
        oneOf(STEP_KEYS, tap.step) &&
        typeof tap.reached === "boolean") ||
      typeof tap.packingHome === "boolean")
  );
}
