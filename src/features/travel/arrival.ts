/**
 * "Coach arrives in Dorset, 2:40 PM" says when they get there, and nothing
 * about when it leaves. Every screen asks here, so that none of them takes
 * the one time for the other and sends someone out hours too late.
 */
import type { Activity } from "@/lib/database.types";

type Timed = Pick<Activity, "category" | "title" | "start_time" | "end_time">;

const ARRIVES =
  /\b(?:arriv(?:es?|ing|al)|gets(?: us| me)? (?:in(?:to)?|back|home|there|to)|pulls in(?:to)?|due (?:in(?:to)?|back)|touches down|lands(?= (?:in|at)\b|$))\b/i;
/** "Taxi on arrival" and "Bus after we arrive" leave at their time. */
const AFTER_IT =
  /\b(?:after|once|when|until|before)\b|\b(?:on|upon|from|for|at|to)\s+(?:(?:the|our|my|your|their)\s+)?$/i;

function isNamedAfterArrival(title: string): boolean {
  const found = title.match(ARRIVES);
  return found !== null && !AFTER_IT.test(title.slice(0, found.index));
}

/** Whether a journey is named after where it gets in, whatever its times. */
export const saysItArrives = (plan: Pick<Timed, "category" | "title">) =>
  plan.category === "travel" && isNamedAfterArrival(plan.title);

/**
 * True for a journey that was given one time, and its name says that it is
 * when it gets in. With an end time as well, the first is when it leaves.
 */
export const isArrival = (plan: Timed): boolean =>
  plan.start_time !== null && !plan.end_time && saysItArrives(plan);

/**
 * When a journey gets in, as long as nothing says when it leaves: by its name,
 * or because it has an end and no start. Null for every other plan.
 */
export function arrivesAt(plan: Timed): string | null {
  if (plan.category !== "travel") return null;
  if (!plan.start_time) return plan.end_time;
  return isArrival(plan) ? plan.start_time : null;
}

/** The one hour a plan is known by: when it starts, or else when it gets in. */
export const hourOf = (plan: Timed): string | null =>
  plan.start_time ?? arrivesAt(plan);
