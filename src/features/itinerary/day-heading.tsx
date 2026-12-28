"use client";

import { useToday } from "@/components/use-today";
import { formatMonthDay, formatWeekday } from "@/lib/dates";

export function DayHeading({ day }: { day: string }) {
  const today = useToday();
  return (
    <h2 className="flex items-baseline gap-2">
      <span className="font-display text-2xl">{formatWeekday(day)}</span>
      <span className="text-muted">{formatMonthDay(day)}</span>
      {today === day && (
        <span className="rounded-full bg-clay px-2 py-0.5 text-xs font-semibold text-white">
          Today
        </span>
      )}
    </h2>
  );
}
