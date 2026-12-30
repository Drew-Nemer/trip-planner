"use client";

import { ChevronRight, Plus } from "lucide-react";
import { type ReactNode, useState } from "react";
import { shortClock, toClock, toMinutes } from "@/features/day-list/row-style";
import type { PlanChange } from "@/features/itinerary/change-plan";
import { arrivesAt, isArrival } from "@/features/travel/arrival";
import { modeOf } from "@/features/travel/modes";
import type { Activity } from "@/lib/database.types";
import { addDays, eachDay, formatTime, formatWeekday } from "@/lib/dates";
import { TimeWheel } from "./time-wheel";
import { nextDay } from "./track";
import type { TripFacts } from "./types";

/** Where the wheel starts for a plan that has no time yet. */
function usualStart(plan: Activity): string {
  const usual = startByKind(plan);
  // An hour before it gets in at the latest, where only that is known.
  const getsIn = arrivesAt(plan)?.slice(0, 5);
  if (!getsIn) return usual;
  const latest = toClock(Math.max(0, toMinutes(getsIn) - 60));
  return usual < latest ? usual : latest;
}

function startByKind(plan: Activity): string {
  // In "the afternoon", or between two others: where it stands in its day.
  if (plan.place_at !== null) {
    return toClock(Math.floor(plan.place_at / 30) * 30);
  }
  if (plan.category === "lodging") return "15:00";
  if (plan.category !== "food") return "10:00";
  if (/breakfast|brunch|coffee|bakery/i.test(plan.title)) return "09:00";
  return /lunch/i.test(plan.title) ? "12:30" : "19:00";
}

type End = "start" | "end";

/**
 * The day and the times of a plan: a row of days, "Starts" and "Ends", and a
 * wheel for whichever of the two is underlined. A stay has a day for each.
 */
export function WhenView({
  plan,
  days,
  trip,
  startsOnEnd = false,
  onChange,
  leaves,
  onLeaves,
  loose,
}: {
  plan: Activity;
  /** The days to pick from. */
  days: string[];
  trip: TripFacts;
  /** Opens on when it ends, for a check-out that has no time yet. */
  startsOnEnd?: boolean;
  onChange: (change: PlanChange) => Promise<boolean>;
  /** "7:10", when there is a time to set off by. */
  leaves?: string | null;
  onLeaves?: () => void;
  /** What to pick from while it has no time: "Morning", "Evening". */
  loose?: ReactNode;
}) {
  const isStay = plan.category === "lodging";
  const goes = plan.category === "travel";
  // "Coach arrives in Dorset" has its one hour under "Arrives", though it is
  // saved as the start. Both move to where they belong with the other hour.
  const arrives = isArrival(plan);
  const getsIn = arrivesAt(plan);
  const start = getsIn ? null : (plan.start_time?.slice(0, 5) ?? null);
  const stop = (getsIn ?? plan.end_time)?.slice(0, 5) ?? null;
  const [end, setEnd] = useState<End>(
    // Of a journey that only says when it gets in, the other hour is asked.
    startsOnEnd && !getsIn ? "end" : "start",
  );
  // What was known stays put while the hour it leaves is found on the wheel.
  // Otherwise a later start takes the end along.
  const [keepsEnd] = useState(getsIn !== null);
  const onEnd = end === "end" && (isStay || stop !== null);
  const value = onEnd ? stop : start;
  const [first, second] = isStay
    ? ["Check in", "Check out"]
    : goes
      ? ["Leaves", "Arrives"]
      : ["Starts", "Ends"];
  const day =
    onEnd && isStay ? (plan.end_day ?? addDays(plan.day, 1)) : plan.day;
  // Check-out is after check-in, and can be the morning after the last day.
  const offered =
    onEnd && isStay
      ? eachDay(addDays(plan.day, 1), addDays(trip.end_date, 1))
      : days;

  const tab = (
    which: End,
    label: string,
    time: string | null,
    morning?: string,
  ) => {
    const on = which === (onEnd ? "end" : "start");
    return (
      <button
        type="button"
        aria-pressed={on}
        className="group/tab flex h-11 cursor-pointer items-center px-0.5 text-base"
        onClick={() => setEnd(which)}
      >
        <span
          className={`border-b-[3px] pb-[3px] tabular-nums ${
            on
              ? "border-[#302c7c] font-extrabold text-foreground"
              : "border-transparent font-bold text-muted-foreground"
          }`}
        >
          {label} {morning && `${morning} `}
          {time && shortClock(time)}
        </span>
      </button>
    );
  };

  return (
    <>
      <DayChips
        days={offered}
        day={day}
        onPick={(to) =>
          onChange(onEnd && isStay ? { end_day: to } : { day: to })
        }
      />
      <div className="mt-2.5 flex items-center justify-center gap-3.5">
        {tab("start", first, start)}
        {isStay || stop ? (
          tab("end", second, stop, isStay ? undefined : nextDay(plan))
        ) : start ? (
          <button
            type="button"
            className="flex h-11 cursor-pointer items-center gap-1 text-base font-bold text-[#302c7c]"
            onClick={async () => {
              if (
                await onChange({ end_time: toClock(toMinutes(start) + 60) })
              ) {
                setEnd("end");
              }
            }}
          >
            <Plus className="size-4.5" strokeWidth={2.6} aria-hidden /> {second}
          </button>
        ) : null}
      </div>
      {value ? (
        <TimeWheel
          // Each end has its own wheel, so turning one never moves the other.
          key={onEnd ? "end" : "start"}
          label={onEnd ? second : first}
          value={value}
          step={goes && modeOf(plan) !== "drive" ? 1 : 5}
          onChange={(time) =>
            onChange(
              onEnd
                ? { [arrives ? "start_time" : "end_time"]: time }
                : { start_time: time, ...(keepsEnd && { end_time: stop }) },
            )
          }
        />
      ) : (
        <button
          type="button"
          className="press mt-3 flex h-[50px] w-full cursor-pointer items-center justify-center gap-2 rounded-[15px] bg-[#302c7c]/8 text-[15.5px] font-extrabold text-[#302c7c]"
          onClick={() =>
            onChange(
              onEnd
                ? { end_time: "11:00" }
                : {
                    start_time: usualStart(plan),
                    ...(keepsEnd && { end_time: stop }),
                  },
            )
          }
        >
          <Plus className="size-5" strokeWidth={2.6} aria-hidden /> Set a time
        </button>
      )}
      {/* A part of the day takes all of a plan's hours off. */}
      {!start && !getsIn && loose && <div className="mt-3">{loose}</div>}
      {value && (
        <button
          type="button"
          className="mx-auto mt-1 block h-11 cursor-pointer px-3 text-sm font-semibold text-muted-foreground underline underline-offset-4"
          onClick={async () => {
            await onChange(
              onEnd && !arrives ? { end_time: null } : { start_time: null },
            );
            if (!isStay) setEnd("start");
          }}
        >
          {onEnd && !isStay ? "No end" : "No time"}
        </button>
      )}
      {leaves && onLeaves && !(onEnd && isStay) && (
        <button
          type="button"
          className="mt-3 flex min-h-12 w-full cursor-pointer items-center justify-between border-t border-line pt-1 text-left text-[15.5px] font-bold"
          onClick={onLeaves}
        >
          Leave {formatTime(leaves)}
          <ChevronRight className="size-5 text-muted-foreground" aria-hidden />
        </button>
      )}
    </>
  );
}

/** The days, side by side, with the picked one in ink blue and in sight. */
export function DayChips({
  days,
  day,
  onPick,
}: {
  days: string[];
  day: string;
  onPick: (day: string) => void;
}) {
  const offered = days.includes(day) ? days : [...days, day].sort();
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset can't scroll sideways everywhere
    <div
      role="group"
      aria-label="Day"
      className="-mx-4 flex snap-x scroll-px-4 gap-1.5 overflow-x-auto px-4 py-0.5 [scrollbar-width:none]"
    >
      {offered.map((one) => {
        const on = one === day;
        return (
          <button
            key={one}
            type="button"
            aria-pressed={on}
            aria-label={`${formatWeekday(one)} ${Number(one.slice(8))}`}
            ref={(node) => {
              if (on && node && !node.dataset.seen) {
                node.dataset.seen = "yes";
                node.scrollIntoView({ block: "nearest", inline: "center" });
              }
            }}
            className={`press flex h-[54px] min-w-[54px] flex-1 shrink-0 cursor-pointer snap-start flex-col items-center justify-center rounded-2xl ${
              on ? "bg-[#302c7c] text-white" : "hover:bg-[#302c7c]/8"
            }`}
            onClick={() => {
              if (!on) onPick(one);
            }}
          >
            <span className="text-[13.5px] leading-[17px] font-bold">
              {formatWeekday(one).slice(0, 3)}
            </span>
            <span className="text-lg leading-[21px] font-extrabold tabular-nums">
              {Number(one.slice(8))}
            </span>
          </button>
        );
      })}
    </div>
  );
}
