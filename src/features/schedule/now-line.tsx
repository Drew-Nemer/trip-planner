"use client";

import { useNow } from "@/components/use-now";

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
