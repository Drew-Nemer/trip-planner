"use client";

import { useToday } from "@/components/use-today";
import { daysBetween, formatShortDay, formatTime } from "@/lib/dates";

export type UpcomingPlan = {
  id: string;
  title: string;
  day: string;
  start_time: string | null;
};

/**
 * Where the trip stands against today's date on this device: how long until
 * it starts, which day of it this is, and the plan that comes first.
 */
export function TripStanding({
  start,
  end,
  plans,
}: {
  start: string;
  end: string;
  /** The trip's plans in the order they happen. */
  plans: UpcomingPlan[];
}) {
  const today = useToday();
  const length = daysBetween(start, end) + 1;
  const stage = !today
    ? null
    : today < start
      ? "before"
      : today <= end
        ? "during"
        : "after";

  let eyebrow = "Your trip";
  // A space holds the line open until the device's date is known.
  let headline = "\u00a0";
  let detail = "\u00a0";
  if (today && stage === "before") {
    const away = daysBetween(today, start);
    eyebrow = "Countdown";
    headline = away === 1 ? "Tomorrow" : `${away} days to go`;
    detail = `Leaving ${formatShortDay(start)}`;
  } else if (today && stage === "during") {
    eyebrow = "On the trip";
    headline =
      length === 1
        ? "Today"
        : `Day ${daysBetween(start, today) + 1} of ${length}`;
    detail = today === end ? "Last day" : `Heading home ${formatShortDay(end)}`;
  } else if (stage === "after") {
    eyebrow = "Looking back";
    headline = "Trip done";
    detail = `Ended ${formatShortDay(end)}`;
  }

  const next =
    today && stage !== "after"
      ? plans.find((plan) => plan.day >= today)
      : undefined;

  return (
    <section aria-label="Where the trip stands">
      <p className="eyebrow text-brand">{eyebrow}</p>
      <p className="mt-1 font-display text-5xl leading-none sm:text-6xl">
        {headline}
      </p>
      <p className="mt-2 text-muted-foreground">{detail}</p>
      {next && (
        <p className="mt-4 flex items-baseline gap-2 border-t border-border pt-3">
          <span className="eyebrow shrink-0">
            {stage === "before" ? "First up" : "Coming up"}
          </span>
          <span className="min-w-0">
            <span className="font-medium">{next.title}</span>
            <span className="text-muted-foreground">
              {" · "}
              {next.day === today ? "Today" : formatShortDay(next.day)}
              {next.start_time && `, ${formatTime(next.start_time)}`}
            </span>
          </span>
        </p>
      )}
    </section>
  );
}
