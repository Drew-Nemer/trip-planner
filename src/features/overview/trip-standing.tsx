"use client";

import { useNow } from "@/components/use-now";
import { addDays, formatShortDay, formatTime } from "@/lib/dates";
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

  const first =
    now && stage?.phase === "before"
      ? firm.find((plan) => plan.day >= now.today)
      : undefined;
  const tomorrow = now ? addDays(now.today, 1) : null;

  return (
    <div className="space-y-5">
      <section aria-label="Where the trip stands">
        <p className="eyebrow text-brand">{eyebrow}</p>
        <p className="mt-1 font-display text-5xl leading-none sm:text-6xl">
          {headline}
        </p>
        <p className="mt-2 text-muted-foreground">{detail}</p>
        {first && (
          <p className="mt-4 flex items-baseline gap-2 border-t border-border pt-3">
            <span className="eyebrow shrink-0">First up</span>
            <span className="min-w-0">
              <span className="font-medium">{first.title}</span>
              <span className="text-muted-foreground">
                {" · "}
                {formatShortDay(first.day)}
                {first.start_time && `, ${formatTime(first.start_time)}`}
              </span>
            </span>
          </p>
        )}
      </section>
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
