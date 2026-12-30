import { looseTimeLabel } from "@/features/itinerary/loose-time";
import { toClock } from "@/features/itinerary/slots";
import { formatTime, formatWeekday } from "@/lib/dates";
import type { Draft, When } from "./draft";

/** "7:00 PM", "Afternoon", "After lunch", "Any time". */
export function whenWords(when: When | null): string {
  if (when === null) return "Any time";
  if ("at" in when) return formatTime(toClock(when.at));
  if ("part" in when) return looseTimeLabel(when.part);
  const { says } = when.by;
  return says[0].toUpperCase() + says.slice(1);
}

/** "Dinner is on Friday at 7 PM", for the line that offers Undo. */
export function addedWords(
  plan: Pick<Draft, "title" | "day" | "when" | "status">,
): string {
  if (plan.day === null)
    return `${plan.title} is with your ideas, in the trip’s menu`;
  const on = `${plan.title} is ${plan.status === "idea" ? "a maybe " : ""}on ${formatWeekday(plan.day)}`;
  if (plan.when === null) return on;
  if ("at" in plan.when) return `${on} at ${whenWords(plan.when)}`;
  if ("by" in plan.when) return `${on}, ${plan.when.by.says}`;
  const part = whenWords(plan.when).toLowerCase();
  // "Saturday afternoon", but "Saturday, around lunch".
  return part === "lunch" || part === "dinner"
    ? `${on}, around ${part}`
    : `${on} ${part}`;
}
