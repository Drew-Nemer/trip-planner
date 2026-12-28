"use client";

import { CalendarArrowUp, Check } from "lucide-react";
import { Sheet } from "@/components/sheet";
import {
  addDays,
  daysBetween,
  formatMonthDay,
  formatShortDay,
  formatWeekday,
} from "@/lib/dates";
import { usePlanRun } from "./plan-notice";

/**
 * Moves a plan to another day in two taps: open, pick the day. It moves at
 * once, and the notice that says so offers to put it back.
 */
export function MovePlan({
  title,
  day,
  days,
  endDay,
  tripEnd,
  onMove,
}: {
  title: string;
  /** The day the plan is on now. */
  day: string;
  /** The days it can go to: every day of the trip. */
  days: string[];
  /** For a stay: its check-out day, which moves with it. */
  endDay?: string | null;
  /** The trip's last day, to say when a moved stay now runs past it. */
  tripEnd?: string;
  onMove: (to: string) => Promise<unknown>;
}) {
  const run = usePlanRun();
  return (
    <span data-tour="plan-move" className="inline-flex">
      <Sheet
        title="Move to another day"
        triggerLabel={`Move ${title} to another day`}
        triggerClassName="plan-link min-h-11 cursor-pointer"
        trigger={
          <>
            <CalendarArrowUp className="size-4 shrink-0" aria-hidden /> Move
          </>
        }
      >
        <p className="as-typed mb-4 text-sm text-muted-foreground">
          {title} is on {formatWeekday(day)}. Pick the day it moves to. Its time
          and everything else stay as they are.
        </p>
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3">
          {days.map((to) => {
            const here = to === day;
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
                  onClick={(event) => {
                    event.currentTarget.closest("dialog")?.close();
                    // A stay keeps its nights, so its check-out moves too.
                    const leaves = endDay
                      ? addDays(endDay, daysBetween(day, to))
                      : null;
                    run(
                      leaves && tripEnd && leaves > tripEnd
                        ? `Moved to ${formatWeekday(to)}. Check-out is now ${formatShortDay(leaves)}, after the trip ends`
                        : `Moved to ${formatWeekday(to)}`,
                      () => onMove(to),
                      () => onMove(day),
                    );
                  }}
                >
                  <span className="flex items-center gap-1.5 font-medium">
                    {formatWeekday(to)}
                    {here && (
                      <Check className="size-4" aria-label="it is here" />
                    )}
                  </span>
                  <span className="text-sm text-muted-foreground">
                    {formatMonthDay(to)}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </Sheet>
    </span>
  );
}
