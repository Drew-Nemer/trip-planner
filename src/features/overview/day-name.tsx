"use client";

import { useToday } from "@/components/use-today";
import { formatMonthDay, formatWeekday } from "@/lib/dates";

/** "Fri Jan 1", with today picked out. */
export function DayName({ day }: { day: string }) {
  const today = useToday();
  return (
    <span className="flex w-24 shrink-0 flex-col leading-tight">
      <span
        className={today === day ? "font-semibold text-brand" : "font-semibold"}
      >
        {today === day ? "Today" : formatWeekday(day)}
      </span>
      <span className="text-sm text-muted-foreground">
        {formatMonthDay(day)}
      </span>
    </span>
  );
}
