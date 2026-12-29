"use client";

import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { type KeyboardEvent, useRef, useState } from "react";
import { frost } from "@/components/kit/day/frost";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { addDays, eachDay } from "@/lib/dates";
import { cn } from "@/lib/utils";
import styles from "./days.module.css";
import { monthAfter, monthWeeks, pickDay, type Span, sayDays } from "./month";

const monthName = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
const wholeDay = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const utc = (day: string) => new Date(`${day}T00:00:00Z`);

/** Today where the person is, as "2027-01-01". */
function today(): string {
  const now = new Date();
  const two = (number: number) => String(number).padStart(2, "0");
  return `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`;
}

const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const STEPS: Record<string, number> = {
  ArrowLeft: -1,
  ArrowRight: 1,
  ArrowUp: -7,
  ArrowDown: 7,
};

/**
 * A trip's days on one button. It opens a calendar: a tap for the first day,
 * a tap for the last one, and it closes. In a form it is `start_date` and
 * `end_date`; with only the first day picked, the trip is that one day.
 */
export function DaysButton({
  span,
  onSpan,
  open,
  onOpen,
}: {
  span: Span;
  onSpan: (span: Span) => void;
  /** Held by the form, which opens it when the days are still missing. */
  open: boolean;
  onOpen: (open: boolean) => void;
}) {
  const { from, to } = span;
  return (
    <Popover open={open} onOpenChange={onOpen}>
      <PopoverTrigger className={cn(frost("button"), styles.button)}>
        <CalendarDays className="size-5" aria-hidden />
        {from ? sayDays(from, to ?? from) : "Pick the days"}
      </PopoverTrigger>
      <input type="hidden" name="start_date" value={from ?? ""} />
      <input type="hidden" name="end_date" value={to ?? from ?? ""} />
      <PopoverContent
        align="center"
        aria-label="The trip’s days"
        className={styles.calendar}
      >
        <Month
          span={span}
          onPick={(day) => {
            const next = pickDay(span, day);
            onSpan(next);
            if (next.to) onOpen(false);
          }}
        />
      </PopoverContent>
    </Popover>
  );
}

function Month({
  span,
  onPick,
}: {
  span: Span;
  onPick: (day: string) => void;
}) {
  const { from, to } = span;
  const [now] = useState(today);
  const [month, setMonth] = useState((from ?? now).slice(0, 7));
  // The one day the Tab key stops at; the arrow keys move it.
  const [at, setAt] = useState(from ?? now);
  const grid = useRef<HTMLTableElement>(null);
  const choosingLast = from !== null && to === null;
  const inside = new Set(from && to ? eachDay(from, to) : []);
  const stop = at.startsWith(month) ? at : `${month}-01`;

  function onKeyDown(event: KeyboardEvent) {
    const step = STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const next = addDays(stop, step);
    setAt(next);
    setMonth(next.slice(0, 7));
    requestAnimationFrame(() =>
      grid.current?.querySelector<HTMLElement>(`[data-day="${next}"]`)?.focus(),
    );
  }

  return (
    <>
      <div className={styles.months}>
        <button
          type="button"
          aria-label="The month before"
          className={styles.turn}
          onClick={() => setMonth(monthAfter(month, -1))}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <p aria-live="polite">{monthName.format(utc(`${month}-01`))}</p>
        <button
          type="button"
          aria-label="The month after"
          className={styles.turn}
          onClick={() => setMonth(monthAfter(month, 1))}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      </div>
      <table ref={grid} className={styles.days} onKeyDown={onKeyDown}>
        <thead aria-hidden>
          <tr>
            {WEEKDAYS.map((day) => (
              <th key={day}>{day.slice(0, 1)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {monthWeeks(month).map((week) => (
            <tr key={week.find(Boolean)}>
              {week.map((day, place) => (
                <td
                  key={WEEKDAYS[place]}
                  data-inside={day && inside.has(day) ? "" : undefined}
                >
                  {day && (
                    <button
                      type="button"
                      data-day={day}
                      data-end={day === from || day === to ? "" : undefined}
                      data-today={day === now ? "" : undefined}
                      aria-pressed={day === from || day === to}
                      aria-label={wholeDay.format(utc(day))}
                      tabIndex={day === stop ? 0 : -1}
                      onClick={() => {
                        setAt(day);
                        onPick(day);
                      }}
                    >
                      {Number(day.slice(8))}
                    </button>
                  )}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p className={styles.hint} aria-live="polite">
        {choosingLast ? "Now the last day" : "First day, then the last"}
      </p>
    </>
  );
}
