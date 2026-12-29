import { goersByLooks } from "@/features/itinerary/goers";
import { toMinutes } from "@/features/itinerary/slots";
import type { Activity, Person } from "@/lib/database.types";
import { goesTo, saidGoers } from "./who-goes";

type Plan = Pick<
  Activity,
  "id" | "title" | "goers" | "day" | "start_time" | "end_time" | "category"
>;

const HOUR = 60;
const DAY = 24 * HOUR;

/** From when to when a plan lasts, or null for one that fills no time. */
function lasts(plan: Plan): [number, number] | null {
  if (!plan.start_time || plan.category === "lodging") return null;
  const from = toMinutes(plan.start_time);
  const to = plan.end_time ? toMinutes(plan.end_time) : from + HOUR;
  return [from, to < from ? to + DAY : to];
}

function atOnce(one: Plan, other: Plan): boolean {
  if (one.id === other.id || one.day !== other.day) return false;
  const [a, b] = [lasts(one), lasts(other)];
  return a !== null && b !== null && a[0] < b[1] && b[0] < a[1];
}

/**
 * Whether a plan is part of somebody's own day. Everything is, except what
 * they were taken off, by a tap or by the names it starts with.
 *
 * Where nobody has said, the clothes help with two plans at the same time:
 * each person is at the one they have a look for. Clothes alone never take a
 * plan out of anyone's day. Dinner stays in it while only one of them has
 * picked what to wear.
 */
export function ownDays({
  people,
  looks,
  plans,
}: {
  people: Pick<Person, "id" | "name">[];
  looks: { person_id: string | null; plans: Pick<Activity, "id">[] }[];
  plans: Plan[];
}): (personId: string | null | undefined, plan: Plan) => boolean {
  const said = saidGoers(people);
  const byLooks = goersByLooks(looks);
  return (personId, plan) => {
    if (!personId) return true;
    const named = said(plan);
    if (named) return goesTo(named, personId);
    if (goesTo(byLooks(plan), personId)) return true;
    return !plans.some(
      (other) =>
        atOnce(plan, other) &&
        (said(other) ?? byLooks(other))?.includes(personId),
    );
  };
}
