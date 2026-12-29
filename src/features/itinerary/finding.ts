/** What a check has to say, in a shape that any screen can show. */
import type { Activity } from "@/lib/database.types";
import type { TripFix } from "./fixes";

export type TripCheckKind =
  // Two plans in a row.
  | "clash"
  | "missed"
  | "tight"
  | "ready"
  | "close"
  // One plan that doesn't fit the trip.
  | "backwards"
  | "outside"
  | "before-arrival"
  | "after-home"
  | "far"
  // Somewhere to sleep, and getting there.
  | "no-stay"
  | "two-stays"
  | "no-way"
  | "not-booked"
  // Bookings and tickets.
  | "no-code"
  | "may-need-booking"
  | "entry"
  | "no-time"
  // The shape of the days.
  | "full-day"
  | "twice"
  | "no-place"
  | "open-day";

/**
 * How much a finding matters. "fix": the day will go wrong as it stands.
 * "look": worth a look before leaving. "note": good to know, fine to leave.
 */
export type TripCheckWeight = "fix" | "look" | "note";

export type TripFinding = {
  kind: TripCheckKind;
  weight: TripCheckWeight;
  /** The day it is about, or null for something about the whole trip. */
  day: string | null;
  /** The plans it is about, for opening the right one. */
  planIds: string[];
  /** The plan that carries the mark, or null when it is not about one plan. */
  on: string | null;
  /** The whole thing in a sentence, clear on its own in a list. */
  text: string;
  /** A few words for a line under the plan itself, 45 characters at most. */
  short: string;
  /**
   * The same for the same problem each time the trip is read, so that "It's
   * fine" can be remembered. Another day or another plan is a new problem.
   */
  key: string;
  /** One thing to do about it, or null when there is nothing to suggest. */
  fix: TripFix | null;
};

const WEIGHT: Record<TripCheckKind, TripCheckWeight> = {
  clash: "fix",
  missed: "fix",
  tight: "fix",
  ready: "look",
  close: "look",
  backwards: "fix",
  outside: "look",
  "before-arrival": "fix",
  "after-home": "fix",
  far: "look",
  "no-stay": "fix",
  "two-stays": "look",
  "no-way": "look",
  "not-booked": "look",
  "no-code": "look",
  "may-need-booking": "note",
  entry: "look",
  "no-time": "look",
  "full-day": "note",
  twice: "note",
  "no-place": "note",
  "open-day": "note",
};

export function finding(
  kind: TripCheckKind,
  about: {
    day: string | null;
    plans?: Activity[];
    /** The plan that carries the mark: the last one, unless said. */
    on?: Activity | null;
    text: string;
    short: string;
    weight?: TripCheckWeight;
    /** What tells this one apart, when its day and plans don't. */
    key?: string;
    fix?: TripFix | null;
  },
): TripFinding {
  const { day, plans = [], text, short, weight, fix = null } = about;
  const planIds = plans.map((plan) => plan.id);
  const on = about.on === undefined ? plans.at(-1) : about.on;
  // In one order, so that swapping two plans' times is not a new problem.
  const what = about.key ?? [day ?? "trip", ...planIds.toSorted()].join(":");
  return {
    kind,
    weight: weight ?? WEIGHT[kind],
    day,
    planIds,
    on: on?.id ?? null,
    text,
    short,
    key: `${kind}:${what}`,
    fix,
  };
}

/**
 * Where a finding opens on the Plan page: its plan, or else its day. The page
 * opens at the top when it has no such spot.
 */
export function findingHref(planHref: string, finding: TripFinding): string {
  // The plan to change, or else the later one, which is more easily moved.
  const { fix } = finding;
  const plan = fix && fix.do !== "add" ? fix.planId : finding.planIds.at(-1);
  if (plan) return `${planHref}#plan-${plan}`;
  return finding.day ? `${planHref}#day-${finding.day}` : planHref;
}
