"use client";

import { CalendarArrowUp, Check } from "lucide-react";
import { Sheet } from "@/components/sheet";
import { formatMonthDay, formatWeekday } from "@/lib/dates";
import { usePlanRun } from "./plan-notice";

/**
 * Moves a plan to another day in two taps: open, pick the day. It moves at
 * once, and the notice that says so offers to put it back.
 */
export function MovePlan({
  title,
  day,
  days,
  onMove,
}: {
  title: string;
  /** The day the plan is on now. */
  day: string;
  /** The days it can go to: every day of the trip. */
  days: string[];
  onMove: (to: string) => Promise<unknown>;
}) {
  const run = usePlanRun();
  return (
    <span data-tour="plan-move" className="shrink-0">
      <Sheet
        title="Move to another day"
        triggerLabel={`Move ${title} to another day`}
        triggerClassName="mt-2.5 mr-2 grid size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/50"
        trigger={<CalendarArrowUp className="size-5" />}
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
                    run(
                      `Moved to ${formatWeekday(to)}`,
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
