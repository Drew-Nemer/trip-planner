"use client";

import { BedDouble } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { useStartAdding } from "@/features/add-plan/adding";
import { GhostFigure } from "@/features/outfits/ghost-figure";
import { OpenPlan } from "@/features/plan-panel/panel-host";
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

/** The outline where a look is missing: a tap opens the plan it is for. */
export function MissingLook({
  plan,
  isUrgent,
  isPicture = false,
  className,
  style,
}: {
  plan: CalendarPlan;
  isUrgent: boolean;
  /** Only drawn, where what is under it leads somewhere already. */
  isPicture?: boolean;
  className?: string;
  style?: CSSProperties;
}) {
  const outline = (
    <span data-urgent={isUrgent || undefined} className={styles.outline}>
      <GhostFigure className="h-full" />
    </span>
  );
  if (isPicture) {
    return (
      <span
        className={cn(styles.ghost, className, "pointer-events-none")}
        style={style}
      >
        {outline}
      </span>
    );
  }
  return (
    <OpenPlan
      id={plan.id}
      label={`No outfit yet for ${plan.short}`}
      className={cn(styles.ghost, className)}
      style={style}
    >
      {outline}
    </OpenPlan>
  );
}

/** A night without a bed: a tap opens the add panel for those nights. */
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
  const start = useStartAdding();
  // One place for every night in a row that has none.
  const later = facts.days.filter((one) => one.day >= day.day);
  const covered = later.findIndex(({ isStayMissing }) => !isStayMissing);
  const last = later.at(covered === -1 ? -1 : covered - 1) ?? day;
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`No place to stay on ${formatWeekday(day.day)}. Add one.`}
      className={className}
      onClick={() => start({ day: day.day, stayUntil: addDays(last.day, 1) })}
    >
      <span>
        <BedDouble aria-hidden />
        {children}
      </span>
    </button>
  );
}
