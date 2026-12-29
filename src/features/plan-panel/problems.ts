import type { TripCheckKind, TripFinding } from "@/features/itinerary/finding";
import type { TripFix } from "@/features/itinerary/fixes";
import { formatTime } from "@/lib/dates";
import type { PanelView } from "./types";

/** One thing about a plan that doesn't work, as its own screens say it. */
export type PlanProblem = {
  kind: TripCheckKind;
  /** "Overlaps Skiing by 30 min". */
  words: string;
  /** The whole thing in a sentence, for whoever hears it read out. */
  text: string;
  /** What "It's fine" remembers. */
  key: string;
  fix: TripFix | null;
};

/** Said on the plan already: its ticket still to get, its missing time. */
const SAID = new Set<TripCheckKind>(["entry", "no-time", "no-place"]);

/** Where in the opened plan each kind of problem is put right. */
const PART: Partial<Record<TripCheckKind, PanelView>> = {
  far: "place",
  "not-booked": "booking",
};

/** The most pressing thing wrong with a plan, or null. Findings come sorted. */
export function problemOf(
  findings: TripFinding[],
  planId: string,
): PlanProblem | null {
  const found = findings.find(
    ({ on, weight, kind }) =>
      on === planId && weight !== "note" && !SAID.has(kind),
  );
  if (!found) return null;
  const { kind, short, text, key, fix } = found;
  return { kind, words: short, text, key, fix };
}

/** The part of the opened plan where the traveller changes it by hand. */
export const partFor = ({ kind }: PlanProblem): PanelView =>
  PART[kind] ?? "when";

/**
 * What a row in a list says about it: only what makes the day go wrong. A
 * train that is not booked yet can wait until the plan is opened.
 */
export const rowWords = (problem: PlanProblem | null): string | null =>
  problem && problem.kind !== "not-booked" ? problem.words : null;

/**
 * The words on its button in the opened plan. That plan's own name is above
 * it already, and "Open it" is for a list elsewhere.
 */
export function labelFor({ fix }: PlanProblem, openPlanId: string): string {
  if (!fix || fix.words === "Open it") return "Change the time";
  if (fix.do === "times" && fix.planId === openPlanId) {
    const { start_time } = fix.to;
    if (start_time && start_time !== fix.from.start_time) {
      return `Move to ${formatTime(start_time)}`;
    }
  }
  return fix.words;
}
