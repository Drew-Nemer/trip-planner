import type { Stamp } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { addDays } from "@/lib/dates";

/** What the rule reads of a plan. */
type Timed = Pick<
  Activity,
  "id" | "status" | "category" | "day" | "end_day" | "start_time" | "end_time"
>;

/** After the last minute of a day, and before the first of the next. */
const DAY_ENDS = "24:00";

/**
 * When a plan is over, or null for one that never is: a maybe or a skipped
 * plan was not gone to, so it can still be moved to a day that is to come.
 *
 * A plan is over at its end. One with no end time is over when the next plan
 * of its day starts, or else when the day ends. A stay is over at check-out.
 */
export function overAt(plan: Timed, plans: Timed[]): Stamp | null {
  if (plan.status === "idea" || plan.status === "skipped") return null;
  if (plan.category === "lodging") {
    return `${plan.end_day ?? plan.day}T${(plan.end_day && plan.end_time?.slice(0, 5)) || DAY_ENDS}`;
  }
  const { start_time: start, end_time: end } = plan;
  if (start && end) {
    // An end before the start is after midnight.
    const day = end < start ? addDays(plan.day, 1) : plan.day;
    return `${day}T${end.slice(0, 5)}`;
  }
  // A coach that only says when it gets in is over by then.
  if (!start) return `${plan.day}T${end?.slice(0, 5) ?? DAY_ENDS}`;
  const next = plans
    .filter(
      (other) =>
        other.day === plan.day &&
        other.status !== "idea" &&
        other.status !== "skipped" &&
        other.start_time !== null &&
        other.start_time > start,
    )
    .map((other) => other.start_time?.slice(0, 5) ?? DAY_ENDS)
    .sort()[0];
  return `${plan.day}T${next ?? DAY_ENDS}`;
}

/** A clock's reading as a stamp, to compare with `overAt`. */
export function stampOf(now: { today: string; minutes: number }): Stamp {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${now.today}T${two(Math.floor(now.minutes / 60))}:${two(now.minutes % 60)}`;
}

/**
 * Whether a plan is behind the traveller. The one rule for it, everywhere:
 * a plan that is over is not dragged, moved or opened for editing by a tap.
 * `now` comes from `useNow`, and is null while the time is not known.
 */
export function isPlanOver(
  plan: Timed,
  /** The trip's plans, or at least the ones of the same day. */
  plans: Timed[],
  now: { today: string; minutes: number } | null,
): boolean {
  if (plan.status === "done") return true;
  const at = overAt(plan, plans);
  return now !== null && at !== null && at <= stampOf(now);
}
