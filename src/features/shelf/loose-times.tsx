"use client";

import { addedWords } from "@/features/add-plan/words";
import { putBackPlans } from "@/features/itinerary/change-actions";
import type { PlanBefore } from "@/features/itinerary/change-plan";
import { LOOSE_TIMES, partOfDay } from "@/features/itinerary/loose-time";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import type { Activity } from "@/lib/database.types";
import { formatWeekday } from "@/lib/dates";
import { placePlan } from "./actions";
import { PartsOfDay } from "./parts-of-day";

/** The night's stay and a booking are where they are. */
export const canLeaveItsTime = ({
  category,
  status,
}: Pick<Activity, "category" | "status">) =>
  category !== "lodging" && status !== "booked";

/**
 * For the opened plan: a part of the day in place of a time. It does by tap
 * and keyboard what dragging does on the days.
 */
export function LooseTimes({
  plan,
  spaceKey,
  day,
  onDone,
}: {
  plan: Activity;
  spaceKey: string;
  /** The day picked for it, which may be another than it is on. */
  day: string;
  onDone: () => void;
}) {
  const run = usePlanRun();
  if (!canLeaveItsTime(plan)) return null;
  // One put between two others stands for the part the days show it in.
  const words = partOfDay(plan);
  const part = LOOSE_TIMES.find(({ label }) => label === words);
  return (
    <PartsOfDay
      label={`Without a set time on ${formatWeekday(day)}`}
      current={
        plan.start_time || plan.day !== day ? undefined : (part?.at ?? null)
      }
      onPick={(at) => {
        const part = LOOSE_TIMES.find((one) => one.at === at);
        const when = part ? { part: part.key } : null;
        let before: PlanBefore = [];
        onDone();
        run(
          addedWords({ ...plan, day, when }),
          async () => {
            const spot = { to: "part", day, at } as const;
            before = (await placePlan(spaceKey, plan.id, spot)).undo;
          },
          () => putBackPlans(spaceKey, before),
        );
      }}
    />
  );
}
