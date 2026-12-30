import type { TripCheckKind, TripFinding } from "@/features/itinerary/finding";
import { arrivesAt } from "@/features/travel/arrival";
import type { Activity } from "@/lib/database.types";

/** What about a plan isn't sure yet, and is meant to be sorted out later. */
export type StillOpen = {
  about: "booking" | "time";
  /** "Not booked yet". */
  words: string;
  /** More about it, where the plan's kind has more to say. */
  detail: string | null;
  /** What "No booking needed" remembers: see `setCheckQuiet`. */
  key: string;
};

type Marked = Pick<
  Activity,
  "id" | "title" | "category" | "start_time" | "end_time"
>;

const ABOUT: Partial<Record<TripCheckKind, StillOpen["about"]>> = {
  "not-booked": "booking",
  "may-need-booking": "booking",
  "no-time": "time",
};

/**
 * What is still open about a plan, or null. The one rule for the small
 * symbol, so that no two screens disagree: it goes by the checks of the trip
 * (`getTripChecks`), which leave out whatever somebody has said is fine. A
 * maybe has a look of its own, and is never marked as well.
 */
export function stillOpen(
  findings: TripFinding[],
  plan: Marked,
): StillOpen | null {
  const found = findings.find(({ on, kind }) => on === plan.id && ABOUT[kind]);
  const about = found && ABOUT[found.kind];
  if (!about) return null;
  const { key } = found;
  if (about === "time") {
    return {
      about,
      words: plan.start_time ? "One of its times is missing" : "No time yet",
      detail: null,
      key,
    };
  }
  return {
    about,
    words: "Not booked yet",
    detail: plan.category === "travel" ? timesOpen(plan) : null,
    key,
  };
}

/** Which of a journey's two times nobody has put in yet. */
function timesOpen(plan: Marked) {
  if (arrivesAt(plan)) return "When it leaves is open too";
  if (!plan.start_time) return "Its times are open too";
  return plan.end_time ? null : "When it gets in is open too";
}

/** `stillOpen` for every plan that has something open, by the plan's id. */
export function allStillOpen(
  findings: TripFinding[],
  plans: Marked[],
): Record<string, StillOpen> {
  return Object.fromEntries(
    plans.flatMap((plan) => {
      const open = stillOpen(findings, plan);
      return open ? [[plan.id, open]] : [];
    }),
  );
}
