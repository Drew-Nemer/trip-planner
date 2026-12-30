"use client";

import { BedDouble } from "lucide-react";
import { type CSSProperties, type ReactNode, useRef } from "react";
import { Hanger } from "@/components/icons";
import { useStartAdding } from "@/features/add-plan/adding";
import { GhostFigure } from "@/features/outfits/ghost-figure";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { addDays, daysBetween, formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import type { CalendarFacts } from "./calendar";
import styles from "./calendar.module.css";
import type { CalendarDay, CalendarPlan } from "./calendar-plan";
import { openWords } from "./open-words";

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
    <span
      data-open={isUrgent ? `look ${plan.key}` : undefined}
      data-urgent={isUrgent || undefined}
      className={styles.outline}
    >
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
      <span data-open={`stay ${day.day}`}>
        <BedDouble aria-hidden />
        {children}
      </span>
    </button>
  );
}

/** So long the thing shown last keeps its ring, in milliseconds. */
const SHOWN_MS = 5000;

/** "2 outfits to choose": each tap goes on to the next one and rings it. */
export function OpenThings({ open }: { open: string[] }) {
  const last = useRef(-1);
  const ring = useRef<ReturnType<typeof setTimeout>>(undefined);
  if (open.length === 0) return null;
  const words = openWords(open);
  const hasLooks = open.some((name) => name.startsWith("look "));
  const hasStays = open.some((name) => name.startsWith("stay "));
  return (
    <button
      type="button"
      className={styles.open}
      aria-label={`${open.length} ${words}. Show the next one.`}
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
        clearTimeout(ring.current);
        for (const shown of document.querySelectorAll("[data-shown-open]")) {
          shown.removeAttribute("data-shown-open");
        }
        there?.setAttribute("data-shown-open", "");
        ring.current = setTimeout(
          () => there?.removeAttribute("data-shown-open"),
          SHOWN_MS,
        );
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
      <span className={styles.openCount}>{open.length}</span>
      {/* Beside the bottom menu there is room for the pictures only. */}
      <span className={styles.openWords}>{words}</span>
      <span className={styles.openPictures} aria-hidden>
        {hasLooks && <Hanger />}
        {hasStays && <BedDouble />}
      </span>
    </button>
  );
}
