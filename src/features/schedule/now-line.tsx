"use client";

import { useNow } from "@/components/use-now";
import { useToday } from "@/components/use-today";

/**
 * Marks the heading of the day it is, by the traveller's clock: the word
 * where there is room, a dot where days share the width.
 */
export function TodayMark({ day, roomy }: { day: string; roomy: boolean }) {
  const today = useToday();
  if (today !== day) return null;
  return roomy ? (
    <span className="label-tiny rounded-full bg-brand px-1.5 py-0.5 leading-none text-white">
      Today
    </span>
  ) : (
    <span
      role="img"
      aria-label="Today"
      className="size-2 shrink-0 self-center rounded-full bg-brand"
    />
  );
}

/**
 * The line across today's column at the present minute. It is drawn by the
 * phone, which knows the traveller's clock; the server does not.
 */
export function NowLine({
  day,
  fromHour,
  toHour,
}: {
  day: string;
  fromHour: number;
  toHour: number;
}) {
  const now = useNow();
  if (!now || now.today !== day) return null;
  const hours = now.minutes / 60 - fromHour;
  if (hours < 0 || hours > toHour - fromHour) return null;
  return (
    <div
      role="img"
      aria-label="Now"
      className="pointer-events-none absolute inset-x-0 z-[2] flex items-center"
      style={{ top: `calc(var(--hour) * ${hours})` }}
    >
      <span className="-ml-1 size-2 rounded-full bg-brand" />
      <span className="h-0.5 flex-1 bg-brand" />
    </div>
  );
}
