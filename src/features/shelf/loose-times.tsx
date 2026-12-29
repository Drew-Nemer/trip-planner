"use client";

import { Lightbulb } from "lucide-react";
import { addedWords } from "@/features/add-plan/words";
import { LOOSE_TIMES } from "@/features/itinerary/loose-time";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import type { Activity } from "@/lib/database.types";
import { formatWeekday } from "@/lib/dates";
import { placePlan, putBack } from "./actions";
import { PartsOfDay } from "./parts-of-day";
import { type Spot, whereOf } from "./place";

/**
 * For the opened plan: a part of the day in place of a time, or back to the
 * ideas. It does by tap and keyboard what dragging does on the days.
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
  // The night's stay and a booking are where they are.
  if (plan.category === "lodging" || plan.status === "booked") return null;
  const move = (words: string, spot: Spot) => {
    onDone();
    run(
      words,
      () => placePlan(spaceKey, plan.id, spot),
      () => putBack(spaceKey, plan.trip_id, [whereOf(plan)]),
    );
  };
  return (
    <div className="space-y-3">
      <PartsOfDay
        label={`Without a set time on ${formatWeekday(day)}`}
        current={
          plan.start_time || plan.day !== day ? undefined : plan.place_at
        }
        onPick={(at) => {
          const part = LOOSE_TIMES.find((one) => one.at === at);
          const when = part ? { part: part.key } : null;
          move(addedWords({ ...plan, day, when }), { to: "part", day, at });
        }}
      />
      <button
        type="button"
        onClick={() =>
          move(`${plan.title} is back with your ideas`, { to: "shelf" })
        }
        className="press flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-line bg-card font-semibold hover:border-pine"
      >
        <Lightbulb className="size-4.5" aria-hidden />
        Back to ideas
      </button>
    </div>
  );
}
