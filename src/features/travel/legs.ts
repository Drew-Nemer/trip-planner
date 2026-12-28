import type { Activity } from "@/lib/database.types";

function toMinutes(clock: string): number {
  const [hours, minutes] = clock.split(":").map(Number);
  return hours * 60 + minutes;
}

const isLeg = (plan: Activity) =>
  plan.category === "travel" &&
  plan.status !== "idea" &&
  plan.status !== "skipped";

/**
 * How long a leg takes, from the time it leaves to the time it arrives. A
 * leg that arrives "before" it leaves has run past midnight. Null unless
 * both times are known.
 */
export function legMinutes(
  plan: Pick<Activity, "start_time" | "end_time">,
): number | null {
  if (!plan.start_time || !plan.end_time) return null;
  const minutes = toMinutes(plan.end_time) - toMinutes(plan.start_time);
  return minutes < 0 ? minutes + 24 * 60 : minutes;
}

/**
 * The wait between two legs of a journey on the same day: from one arriving
 * to the next leaving, in minutes. Negative when the next one leaves before
 * the first gets in, which is worth saying. Null unless both are legs and
 * both of those times are known.
 */
export function waitBetween(
  previous: Activity | undefined,
  next: Activity,
): number | null {
  if (!previous || !isLeg(previous) || !isLeg(next)) return null;
  if (previous.day !== next.day) return null;
  if (!previous.end_time || !next.start_time) return null;
  // An overnight leg arrives tomorrow; nothing later today waits on it.
  if (previous.start_time && previous.end_time < previous.start_time) {
    return null;
  }
  return toMinutes(next.start_time) - toMinutes(previous.end_time);
}
