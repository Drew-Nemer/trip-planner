import { apart, type GoersOf } from "@/features/itinerary/goers";
import { isMoment } from "@/features/itinerary/kinds";
import type { Activity } from "@/lib/database.types";
import { toMinutes } from "./row-style";

/** Starting farther apart than this, one plan reads better below the other. */
const SAME_HOUR = 60;
/** A plan with no end time is taken to go on for an hour. */
const USUAL = 60;

function areTogether(one: Activity, other: Activity, goersOf: GoersOf) {
  if (!one.start_time || !other.start_time) return false;
  if ([one, other].some((plan) => isMoment(plan) || plan.status === "skipped"))
    return false;
  const start = toMinutes(one.start_time);
  const typed = one.end_time ? toMinutes(one.end_time) : start + USUAL;
  // An end before the start is after midnight.
  const end = typed > start ? typed : 24 * 60;
  const next = toMinutes(other.start_time);
  return (
    next - start <= SAME_HOUR &&
    (next === start || next < end) &&
    apart(goersOf(one), goersOf(other))
  );
}

/**
 * The plans of a day that different people are at in the same hour, which
 * share a row: the second of each two by the id of the first. `plans` are in
 * the order of the day.
 */
export function sideBySide(
  plans: Activity[],
  goersOf: GoersOf,
): Map<string, Activity> {
  const pairs = new Map<string, Activity>();
  for (let index = 0; index < plans.length - 1; index++) {
    const [one, other] = [plans[index], plans[index + 1]];
    if (!areTogether(one, other, goersOf)) continue;
    pairs.set(one.id, other);
    index++;
  }
  return pairs;
}

/** "June", or "Maya and June", unless the plan's own name says it. */
export function whoIn(title: string, names: string[]): string | null {
  const said = title.toLowerCase();
  const all = names.every((name) => said.includes(name.toLowerCase()));
  return all ? null : names.join(" and ");
}
