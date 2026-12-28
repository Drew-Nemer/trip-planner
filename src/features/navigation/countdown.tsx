"use client";

import { useNow } from "@/components/use-now";
import type { Stamp } from "@/lib/clock";
import { describeTiming } from "@/lib/dates";

/** "In 4 days" or "Day 2 of 3", small, beside a page's title. */
export function Countdown({
  start,
  end,
  nowOnServer,
}: {
  start: string;
  end: string;
  nowOnServer: Stamp | null;
}) {
  const now = useNow(nowOnServer);
  if (!now) return null;
  const during = start <= now.today && now.today <= end;
  return (
    // Teal only while the trip is on: it means now. Red is for what is
    // still to pack, so a trip that is only getting closer is not red.
    <span className={`shrink-0 font-bold ${during ? "text-brand" : ""}`}>
      {describeTiming(start, end, now.today)}
    </span>
  );
}
