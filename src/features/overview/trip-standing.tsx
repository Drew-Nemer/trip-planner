"use client";

import { Fragment, useId, useState } from "react";
import { QuickAdd } from "@/components/quick-add";
import { useNow } from "@/components/use-now";
import type { Stamp } from "@/lib/clock";
import { addDays, eachDay, formatWeekday } from "@/lib/dates";
import { DayPath } from "./day-path";
import { stopTones } from "./path";
import type { PlanView } from "./plan-view";
import { tripStage } from "./timeline";
import { TodayTimeline } from "./today-timeline";

/**
 * Where the trip stands against the date and time on this device. Before the
 * trip it counts down. Under that is the trip as a path, one day at a time,
 * with a box that adds a plan to the day shown: the one place to start.
 * During the trip it turns into today: what is on, what is next and when to
 * leave.
 */
export function TripStanding({
  start,
  end,
  nowOnServer,
  plans,
  staying,
  planHref,
  packingHref,
  packedForHome,
  onRepack,
  onAddPlan,
  onAddPlace,
}: {
  start: string;
  end: string;
  /** The traveller's time as the server knows it, until the device says. */
  nowOnServer: Stamp | null;
  /** The trip's plans in the order they happen, ideas included. */
  plans: PlanView[];
  /** Where the travellers sleep each night, by day. */
  staying: Record<string, string[]>;
  planHref: string;
  packingHref: string;
  /** How far packing to go home has got, or null before it is started. */
  packedForHome: string | null;
  /** Starts the ticks for the way home. */
  onRepack: () => Promise<unknown>;
  /** Adds a plan, typed as one line, to a day. */
  onAddPlan: (day: string, input: string) => Promise<unknown>;
  /** Given while the trip has no place yet: where it is going. */
  onAddPlace?: (place: string) => Promise<unknown>;
}) {
  const now = useNow(nowOnServer);
  const addBoxId = useId();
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
  // The dates are in the header just above, so they are not said again here.
  let detail: string | null = null;
  if (stage?.phase === "before") {
    eyebrow = "Countdown";
    headline =
      stage.daysAway === 1 ? "Tomorrow" : `${stage.daysAway} days to go`;
  } else if (stage?.phase === "during") {
    eyebrow = "On the trip";
    headline =
      stage.length === 1
        ? "Today"
        : `Day ${stage.dayNumber} of ${stage.length}`;
    detail = stage.lastDay && stage.length > 1 ? "Last day" : null;
  } else if (stage?.phase === "after") {
    eyebrow = "Looking back";
    headline = "Trip done";
  }

  const tomorrow = now ? addDays(now.today, 1) : null;
  // Until the device's date is known the path is drawn as a day still to
  // come, so nothing below it moves when the date arrives.
  const today = now?.today ?? null;
  const over = today !== null && shown < today;

  return (
    <div className="space-y-5">
      <section aria-label="Where the trip stands">
        {/* Teal only while the trip is on: it means now. */}
        <p
          className={`eyebrow ${stage?.phase === "during" ? "text-brand" : ""}`}
        >
          {eyebrow}
        </p>
        <p className="mt-1 font-display text-5xl leading-none sm:text-6xl">
          {headline}
        </p>
        {detail && <p className="mt-2 text-muted-foreground">{detail}</p>}
        {onAddPlace && (
          <div className="mt-4 max-w-md">
            <QuickAdd
              onAdd={onAddPlace}
              label="Where are you going?"
              placeholder="Where are you going?"
            />
          </div>
        )}
      </section>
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
                  {day === today
                    ? "Today"
                    : `${formatWeekday(day).slice(0, 3)} ${Number(day.slice(8))}`}
                </button>
              </Fragment>
            ))}
          </nav>
        )}
        <DayPath
          key={shown}
          day={shown}
          plans={stops}
          tones={stopTones(
            stops,
            now && shown === today ? now.minutes : over ? "over" : null,
          )}
          today={shown === today}
          planHref={planHref}
          // A day that is over has no spaces to fill.
          addBoxId={over ? undefined : addBoxId}
        />
        {!over && (
          <div className="max-w-md">
            <QuickAdd
              key={shown}
              id={addBoxId}
              onAdd={(input) => onAddPlan(shown, input)}
              label={`Add a plan for ${formatWeekday(shown)}`}
              placeholder={
                stops.length === 0
                  ? `${formatWeekday(shown)}: dinner 7pm, or “skiing?”`
                  : `Add to ${formatWeekday(shown)}…`
              }
            />
          </div>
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
          packedForHome={packedForHome}
          onRepack={onRepack}
        />
      )}
    </div>
  );
}
