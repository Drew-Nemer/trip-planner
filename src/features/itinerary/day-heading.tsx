"use client";

import type { ReactNode } from "react";
import { useToday } from "@/components/use-today";
import { formatMonthDay, formatWeekday } from "@/lib/dates";

export function DayHeading({
  day,
  children,
}: {
  day: string;
  /** Shown under the date, such as the day's weather. */
  children?: ReactNode;
}) {
  const today = useToday();
  return (
    <div>
      <h2 className="flex items-baseline gap-2">
        <span className="font-display text-2xl">{formatWeekday(day)}</span>
        <span className="text-muted-foreground">{formatMonthDay(day)}</span>
        {today === day && (
          <span className="rounded-full bg-clay px-2 py-0.5 text-xs font-semibold text-white">
            Today
          </span>
        )}
      </h2>
      {children}
    </div>
  );
}
