"use client";

import Link from "next/link";
import { Fragment, useState } from "react";
import { useNow } from "@/components/use-now";
import { addDays, eachDay, formatShortDay, formatWeekday } from "@/lib/dates";
import { DayPath } from "./day-path";
import { stopTones } from "./path";
import type { PlanView } from "./plan-view";
import { tripStage } from "./timeline";
import { TodayTimeline } from "./today-timeline";

/**
 * Where the trip stands against the date and time on this device. Before the
 * trip it counts down and names the first plan. During the trip it turns into
 * today: what is on, what is next and when to leave.
 */
export function TripStanding({
  start,
  end,
  plans,
  staying,
  planHref,
  packingHref,
}: {
  start: string;
  end: string;
  /** The trip's plans in the order they happen, ideas included. */
  plans: PlanView[];
  /** Where the travellers sleep each night, by day. */
  staying: Record<string, string[]>;
  planHref: string;
  packingHref: string;
}) {
  const now = useNow();
  const stage = now ? tripStage(start, end, now.today) : null;
  // The day whose stops are drawn: today on the trip, the first day before it,
  // or whichever day was tapped.
  const [picked, setPicked] = useState<string | null>(null);
  const days = eachDay(start, end);
  const shown =
    picked ??
    (now && stage?.phase === "during"
      ? now.today
      : (plans.find((plan) => plan.day >= start)?.day ?? start));
  const stops = plans.filter((plan) => plan.day === shown);
  const firm = plans.filter(
    (plan) => plan.status !== "idea" && plan.status !== "skipped",
  );

  let eyebrow = "Your trip";
  // A space holds the line open until the device's date is known.
  let headline = "\u00a0";
  let detail = "\u00a0";
  if (stage?.phase === "before") {
    eyebrow = "Countdown";
    headline =
      stage.daysAway === 1 ? "Tomorrow" : `${stage.daysAway} days to go`;
    detail = `Leaving ${formatShortDay(start)}`;
  } else if (stage?.phase === "during") {
    eyebrow = "On the trip";
    headline =
      stage.length === 1
        ? "Today"
        : `Day ${stage.dayNumber} of ${stage.length}`;
    detail = stage.lastDay ? "Last day" : `Heading home ${formatShortDay(end)}`;
  } else if (stage?.phase === "after") {
    eyebrow = "Looking back";
    headline = "Trip done";
    detail = `Ended ${formatShortDay(end)}`;
  }

  const tomorrow = now ? addDays(now.today, 1) : null;

  return (
    <div className="space-y-5">
      <section aria-label="Where the trip stands">
        <p className="eyebrow text-brand">{eyebrow}</p>
        <p className="mt-1 font-display text-5xl leading-none sm:text-6xl">
          {headline}
        </p>
        <p className="mt-2 text-muted-foreground">{detail}</p>
      </section>
      {now && plans.length > 0 && (
        <section aria-label="The trip day by day" className="space-y-2">
          {days.length > 1 && (
            <nav
              aria-label="Days of the trip"
              className="flex items-center gap-2 overflow-x-auto [scrollbar-width:none]"
            >
              {days.map((day, index) => (
                <Fragment key={day}>
                  {index > 0 && (
                    <span
                      aria-hidden
                      className="h-px min-w-3 flex-1 bg-foreground/25"
                    />
                  )}
                  <button
                    type="button"
                    aria-pressed={day === shown}
                    onClick={() => setPicked(day)}
                    className={`label-tiny press flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 ${day === shown ? "text-foreground" : "font-semibold text-muted-foreground"}`}
                  >
                    {day === shown && (
                      <span
                        aria-hidden
                        className="size-1.5 rounded-full bg-hot"
                      />
                    )}
                    {day === now.today
                      ? "Today"
                      : `${formatWeekday(day).slice(0, 3)} ${Number(day.slice(8))}`}
                  </button>
                </Fragment>
              ))}
            </nav>
          )}
          {stops.length > 0 ? (
            <DayPath
              key={shown}
              day={shown}
              plans={stops}
              tones={stopTones(
                stops,
                shown === now.today
                  ? now.minutes
                  : shown < now.today
                    ? "over"
                    : null,
              )}
              today={shown === now.today}
              planHref={planHref}
            />
          ) : (
            <p className="py-3 text-sm text-muted-foreground">
              Nothing planned for {formatWeekday(shown)} yet.{" "}
              <Link
                href={planHref}
                className="font-medium text-brand underline-offset-4 hover:underline"
              >
                Add a plan
              </Link>
            </p>
          )}
        </section>
      )}
      {now && stage?.phase === "during" && (
        <TodayTimeline
          now={now}
          plans={plans.filter((plan) => plan.day === now.today)}
          staying={staying[now.today] ?? []}
          tomorrow={firm.find((plan) => plan.day === tomorrow) ?? null}
          lastDay={stage.lastDay}
          planHref={planHref}
          packingHref={packingHref}
        />
      )}
    </div>
  );
}
