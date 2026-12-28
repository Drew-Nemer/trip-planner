"use client";

import Link from "next/link";
import { useToday } from "@/components/use-today";

export type StripDay = {
  day: string;
  /** "Sat" */
  weekday: string;
  /** The day of the month. */
  date: number;
  /** Where tapping it goes: the same view, starting on this day. */
  href: string;
  /** Whether the calendar below is showing it. */
  shown: boolean;
  /** False for a day before or after the trip that has something on it. */
  inTrip: boolean;
};

/**
 * The trip's days in a row, like the week strip on a phone's calendar. The
 * days on screen are filled in, today carries a dot, and tapping any day
 * moves the calendar there.
 */
export function DayStrip({ days }: { days: StripDay[] }) {
  const today = useToday();
  return (
    <nav
      aria-label="Days of the trip"
      className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1"
    >
      {days.map(({ day, weekday, date, href, shown, inTrip }) => (
        <Link
          key={day}
          href={href}
          replace
          scroll={false}
          aria-current={shown ? "true" : undefined}
          className={`relative grid min-h-11 min-w-11 shrink-0 place-items-center rounded-2xl border px-2 py-1 transition-colors ${
            shown
              ? "border-primary bg-primary text-primary-foreground"
              : `border-glass-border bg-glass-strong hover:border-foreground/40 ${
                  inTrip ? "text-foreground" : "text-muted-foreground"
                }`
          }`}
        >
          <span className="label-tiny leading-none">{weekday}</span>
          <span className="text-base leading-none font-semibold tabular-nums">
            {date}
          </span>
          {today === day && (
            <span
              role="img"
              aria-label="Today"
              className="absolute -top-0.5 -right-0.5 size-2.5 rounded-full border-2 border-background bg-brand"
            />
          )}
        </Link>
      ))}
    </nav>
  );
}
