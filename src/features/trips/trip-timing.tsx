"use client";

import { useToday } from "@/components/use-today";
import { describeTiming } from "@/lib/dates";

/** "In 4 days", "Day 2 of 3" and so on, by the clock of the device showing it. */
export function TripTiming({ start, end }: { start: string; end: string }) {
  const today = useToday();
  if (!today) return null;
  const timing = describeTiming(start, end, today);
  const past = timing === "Past";
  return (
    <span
      className={`shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${
        past ? "bg-line/60 text-muted-foreground" : "bg-mist text-pine-deep"
      }`}
    >
      {timing}
    </span>
  );
}
