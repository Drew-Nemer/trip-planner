import type { TripCheckKind, TripFinding } from "@/features/itinerary/finding";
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
  plan: Pick<Activity, "id" | "category" | "start_time" | "end_time">,
): StillOpen | null {
  const found = findings.find(({ on, kind }) => on === plan.id && ABOUT[kind]);
  const about = found && ABOUT[found.kind];
  if (!about) return null;
  const { key } = found;
  const { category, start_time, end_time } = plan;
  if (about === "time") {
    return {
      about,
      words: start_time ? "One of its times is missing" : "No time yet",
      detail: null,
      key,
    };
  }
  return {
    about,
    words: "Not booked yet",
    detail: category === "travel" ? timesOpen(start_time, end_time) : null,
    key,
  };
}

/** Which of a journey's two times nobody has put in yet. */
function timesOpen(leaves: string | null, getsIn: string | null) {
  if (leaves && getsIn) return null;
  if (leaves) return "When it gets in is open too";
  return getsIn ? "When it leaves is open too" : "Its times are open too";
}

/** `stillOpen` for every plan that has something open, by the plan's id. */
export function allStillOpen(
  findings: TripFinding[],
  plans: Pick<Activity, "id" | "category" | "start_time" | "end_time">[],
): Record<string, StillOpen> {
  return Object.fromEntries(
    plans.flatMap((plan) => {
      const open = stillOpen(findings, plan);
      return open ? [[plan.id, open]] : [];
    }),
  );
}
