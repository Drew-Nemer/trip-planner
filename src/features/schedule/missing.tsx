"use client";

import { BedDouble } from "lucide-react";
import { type CSSProperties, type ReactNode, useRef } from "react";
import { Sheet } from "@/components/sheet";
import { ActivityForm } from "@/features/itinerary/activity-form";
import { GhostFigure } from "@/features/outfits/ghost-figure";
import { ToLook } from "@/features/outfits/to-look";
import { addDays, daysBetween, formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { CalendarFacts } from "./calendar";
import styles from "./calendar.module.css";
import type { CalendarDay, CalendarPlan } from "./calendar-plan";

/** From this many days before, a missing look is red instead of calm. */
const RED_WITHIN = 7;

export function isUrgentOn(day: string, today: string | undefined): boolean {
  if (!today) return false;
  const away = daysBetween(today, day);
  return away >= 0 && away <= RED_WITHIN;
}

/** What is still missing, by the names its places in the page go by. */
export function findOpen(
  days: CalendarDay[],
  isUrgent: (day: string) => boolean,
): string[] {
  return days.flatMap(({ day, plans, isStayMissing }) => [
    ...plans
      .filter(({ isBare }) => isBare && isUrgent(day))
      .map(({ key }) => `look ${key}`),
    ...(isStayMissing ? [`stay ${day}`] : []),
  ]);
}

/** The outline where a look is missing: a tap opens the stage for it. */
export function MissingLook({
  plan,
  isUrgent,
  className,
  style,
}: {
  plan: CalendarPlan;
  isUrgent: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <ToLook
      plan={plan}
      worn={plan.worn}
      label={`Pick a look for ${plan.short}`}
      className={cn(styles.ghost, className)}
      style={style}
    >
      <span
        data-open={isUrgent ? `look ${plan.key}` : undefined}
        data-urgent={isUrgent || undefined}
        className={styles.outline}
      >
        <GhostFigure className="h-full" />
      </span>
    </ToLook>
  );
}

/** A night without a bed: a tap opens the form for the place to stay. */
export function MissingStay({
  day,
  facts,
  className,
  children,
}: {
  day: CalendarDay;
  facts: CalendarFacts;
  className: string;
  children?: ReactNode;
}) {
  // One place for every night in a row that has none.
  const later = facts.days.filter((one) => one.day >= day.day);
  const covered = later.findIndex(({ isStayMissing }) => !isStayMissing);
  const last = later.at(covered === -1 ? -1 : covered - 1) ?? day;
  return (
    <Sheet
      title="Add a place to stay"
      triggerLabel={`No place to stay on ${formatWeekday(day.day)}. Add one.`}
      triggerClassName={className}
      trigger={
        <span data-open={`stay ${day.day}`}>
          <BedDouble aria-hidden />
          {children}
        </span>
      }
    >
      <ActivityForm
        action={facts.addStay}
        day={day.day}
        start={{
          category: "lodging",
          status: "booked",
          end_day: addDays(last.day, 1),
        }}
        tripMode={facts.trip.travel_mode}
      />
    </Sheet>
  );
}

/** "2 open": each tap goes on to the next thing that is missing. */
export function OpenThings({ open }: { open: string[] }) {
  const last = useRef(-1);
  if (open.length === 0) return null;
  return (
    <button
      type="button"
      className={styles.open}
      aria-label={`${open.length} open. Show the next one.`}
      onClick={() => {
        last.current = (last.current + 1) % open.length;
        const there = document.querySelector<HTMLElement>(
          `[data-open="${CSS.escape(open[last.current])}"]`,
        );
        const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
        there?.scrollIntoView({
          block: "center",
          inline: "center",
          behavior: calm ? "instant" : "smooth",
        });
        there?.closest("button")?.focus({ preventScroll: true });
        there?.animate(
          [
            { scale: 1 },
            { scale: 1.25, offset: 0.35 },
            { scale: 1, offset: 0.6 },
            { scale: 1.12, offset: 0.8 },
            { scale: 1 },
          ],
          { duration: calm ? 0 : 900, delay: 250 },
        );
      }}
    >
      <span>{open.length}</span> open
    </button>
  );
}
