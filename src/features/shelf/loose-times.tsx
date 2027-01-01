"use client";

import type { PlanChange } from "@/features/itinerary/change-plan";
import { LOOSE_TIMES, partOfDay } from "@/features/itinerary/loose-time";
import type { Activity } from "@/lib/database.types";
import { formatWeekday } from "@/lib/dates";
import { PartsOfDay } from "./parts-of-day";

/** The night's stay and a booking are where they are. */
export const canLeaveItsTime = ({
  category,
  status,
}: Pick<Activity, "category" | "status">) =>
  category !== "lodging" && status !== "booked";

/**
 * For the opened plan: a part of the day in place of a time. It does by tap
 * and keyboard what dragging does on the days. Like a day or a time it is
 * marked at once, and Done goes back: one that went back by itself took Done
 * away from under the finger (TST-7 run 8, finding 23).
 */
export function LooseTimes({
  plan,
  onChange,
}: {
  plan: Activity;
  onChange: (change: PlanChange) => void;
}) {
  if (!canLeaveItsTime(plan)) return null;
  // One put between two others stands for the part the days show it in.
  const words = partOfDay(plan);
  const part = LOOSE_TIMES.find(({ label }) => label === words);
  return (
    <PartsOfDay
      label={`Without a set time on ${formatWeekday(plan.day)}`}
      current={plan.start_time ? undefined : (part?.at ?? null)}
      onPick={(at) =>
        onChange({
          start_time: null,
          place_at: at,
          // Once it has a place it is a plan, no longer a maybe.
          ...(plan.status === "idea" && { status: "planned" }),
        })
      }
    />
  );
}
