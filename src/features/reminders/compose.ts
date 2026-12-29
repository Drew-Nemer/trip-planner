import type { PlanTiming } from "@/features/travel/timing";
import type { Activity, ReminderKind } from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import { eveningTitle, journeyText, leaveTitle } from "./wording";
import { momentOf } from "./zone";

export type Composed = {
  activity_id: string;
  kind: ReminderKind;
  send_at: Date;
  /** After this it is not sent at all. */
  useless_after: Date;
  title: string;
  body: string;
  /** The day it is about. */
  day: string;
};

/** Time to find a coat before the time to leave. */
const LEAVE_AHEAD_MIN = 10;
/** Past the time to leave, a word about it still helps for this long. */
const LEAVE_GRACE_MIN = 5;
const EVENING = "20:00";
const EVENING_LASTS_MIN = 150;
/** Leaving before this, the evening is the time to set an alarm. */
const EARLY = "10:00";

const plus = (at: Date, minutes: number) =>
  new Date(at.getTime() + minutes * 60_000);

/**
 * What to remind the travellers of, from the same times their screens show.
 * A plan with no time to leave by gets nothing, and neither does an idea or
 * a plan that is skipped or done.
 */
export function composeReminders(
  activities: Activity[],
  timings: ReadonlyMap<string, PlanTiming>,
  /** The time zone to read a plan's times in, or null when nobody knows. */
  zoneOf: (plan: Activity, timing: PlanTiming) => string | null,
): Composed[] {
  const leaving = activities
    .flatMap((plan) => {
      const timing = timings.get(plan.id);
      if (!timing?.leaveBy) return [];
      if (plan.status !== "planned" && plan.status !== "booked") return [];
      const zone = zoneOf(plan, timing);
      return zone ? [{ plan, timing, leaveBy: timing.leaveBy, zone }] : [];
    })
    .sort(
      (a, b) =>
        a.plan.day.localeCompare(b.plan.day) ||
        a.leaveBy.localeCompare(b.leaveBy),
    );

  const composed: Composed[] = [];
  const daysBegun = new Set<string>();
  for (const { plan, timing, leaveBy, zone } of leaving) {
    const about = { activity_id: plan.id, day: plan.day };
    const leave = momentOf(plan.day, leaveBy, zone);
    if (!leave) continue;
    composed.push({
      ...about,
      kind: "leave",
      send_at: plus(leave, -LEAVE_AHEAD_MIN),
      useless_after: plus(leave, LEAVE_GRACE_MIN),
      title: leaveTitle(plan, leaveBy),
      body: journeyText(plan, timing),
    });
    // The evening before speaks only of the day's first way out.
    if (daysBegun.has(plan.day)) continue;
    daysBegun.add(plan.day);
    const evening = momentOf(addDays(plan.day, -1), EVENING, zone);
    if (!evening) continue;
    const journey = journeyText(plan, timing);
    composed.push({
      ...about,
      kind: "evening",
      send_at: evening,
      useless_after: plus(evening, EVENING_LASTS_MIN),
      title: eveningTitle(plan, leaveBy),
      body:
        leaveBy < EARLY
          ? `Set your wake-up alarm in Clock. ${journey}`
          : journey,
    });
  }
  return composed;
}
