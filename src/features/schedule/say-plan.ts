import type { CalendarPlan } from "./calendar-plan";
import { clockWithHalf } from "./hours";

/** What a plan is, for whoever has it read out. */
export function sayPlan(plan: CalendarPlan) {
  const { title, start, end, hasEnd, part, status } = plan;
  const when =
    start === null
      ? (part?.toLowerCase() ?? "any time")
      : hasEnd && end !== null
        ? `${clockWithHalf(start)} to ${clockWithHalf(end)}`
        : clockWithHalf(start);
  return [title, when, status === "idea" && "maybe"].filter(Boolean).join(", ");
}
