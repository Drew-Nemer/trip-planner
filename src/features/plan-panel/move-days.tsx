"use client";

import { Check } from "lucide-react";
import { moveActivity } from "@/features/itinerary/actions";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import type { Activity } from "@/lib/database.types";
import {
  addDays,
  daysBetween,
  formatMonthDay,
  formatShortDay,
  formatWeekday,
} from "@/lib/dates";
import type { TripFacts } from "./types";

/**
 * The trip's days, to move a plan to one of them. It moves at once, and the
 * notice that says so offers to put it back.
 */
export function MoveDays({
  plan,
  trip,
  onDone,
}: {
  plan: Activity;
  trip: TripFacts;
  /** Called as soon as a day is picked. */
  onDone: () => void;
}) {
  const run = usePlanRun();
  const move = (day: string) => moveActivity(trip.spaceKey, plan.id, day);
  // A stay keeps its nights, so its check-out moves with it.
  const checkOut = plan.category === "lodging" ? plan.end_day : null;
  return (
    <>
      <p className="as-typed mb-4 text-sm text-muted-foreground">
        {plan.title} is on {formatWeekday(plan.day)}. Pick the day it moves to.
        Its time and everything else stay as they are.
      </p>
      <ul className="grid grid-cols-2 gap-2">
        {trip.days.map((to) => {
          const here = to === plan.day;
          return (
            <li key={to}>
              <button
                type="button"
                disabled={here}
                aria-current={here ? "date" : undefined}
                className={`flex min-h-14 w-full cursor-pointer flex-col items-start justify-center rounded-2xl border px-3.5 text-left ${
                  here
                    ? "cursor-default border-pine bg-pine/10 text-pine-deep"
                    : "border-line bg-card hover:border-pine"
                }`}
                onClick={() => {
                  onDone();
                  const leaves = checkOut
                    ? addDays(checkOut, daysBetween(plan.day, to))
                    : null;
                  run(
                    leaves && leaves > trip.tripEnd
                      ? `Moved to ${formatWeekday(to)}. Check-out is now ${formatShortDay(leaves)}, after the trip ends`
                      : `Moved to ${formatWeekday(to)}`,
                    () => move(to),
                    () => move(plan.day),
                  );
                }}
              >
                <span className="flex items-center gap-1.5 font-medium">
                  {formatWeekday(to)}
                  {here && <Check className="size-4" aria-label="it is here" />}
                </span>
                <span className="text-sm text-muted-foreground">
                  {formatMonthDay(to)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
