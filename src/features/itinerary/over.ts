import type { Activity } from "@/lib/database.types";

const minutesOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** How long a plan with no end is taken to last. */
const USUAL_MINUTES = 60;

/**
 * Whether a plan is behind the traveller: marked done, or over by the clock
 * of whoever is looking. A maybe and a skipped plan are never over, since
 * nobody went.
 */
export function planOver(
  plan: Pick<
    Activity,
    "status" | "category" | "day" | "end_day" | "start_time" | "end_time"
  >,
  now: { today: string; minutes: number } | null,
): boolean {
  if (plan.status === "done") return true;
  if (plan.status === "idea" || plan.status === "skipped" || !now) return false;
  const stay = plan.category === "lodging";
  const last = (stay && plan.end_day) || plan.day;
  if (last !== now.today) return last < now.today;
  if (stay) {
    return plan.end_time !== null && minutesOf(plan.end_time) <= now.minutes;
  }
  if (!plan.start_time) return false;
  const start = minutesOf(plan.start_time);
  const end = plan.end_time ? minutesOf(plan.end_time) : start + USUAL_MINUTES;
  // One that runs past midnight is not over before then.
  return end >= start && end <= now.minutes;
}
