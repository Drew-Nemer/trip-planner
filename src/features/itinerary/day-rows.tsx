"use client";

import { ChevronDown, ChevronUp, Clock } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useNow } from "@/components/use-now";
import { formatDrive } from "@/features/travel/timing";
import { formatTime } from "@/lib/dates";
import { ROW_COLUMNS, ROW_PATH } from "./day-row";
import { type DayMark, readPresent } from "./present";

export type DayRowItem = DayMark & {
  key: string;
  node: ReactNode;
  /** For a link that leads to this row. */
  id?: string;
};

/**
 * A day's rows in order. On the day itself it also says what is next, folds
 * away what is over, and draws the line that marks now. All three come from
 * the phone, which knows the traveller's clock; the server does not.
 */
export function DayRows({ day, rows }: { day: string; rows: DayRowItem[] }) {
  const now = useNow();
  const [unfolded, setUnfolded] = useState(false);
  const present =
    now && now.today === day && rows.length > 0
      ? readPresent(rows, now.minutes)
      : null;
  const earlier = present?.earlier ?? 0;
  const earlierPlans = rows.slice(0, earlier).filter((row) => row.plan).length;
  const shown = rows.map((row, index) => ({ ...row, index }));
  const next = present?.next && {
    ...rows[present.next.index],
    minutes: present.next.minutes,
  };
  const Chevron = unfolded ? ChevronUp : ChevronDown;

  return (
    <>
      {next?.at && (
        <p className="as-typed mb-3 flex items-start gap-2 rounded-xl bg-brand-soft px-3 py-2.5 text-sm text-foreground">
          <Clock className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          <span className="min-w-0 flex-1">
            Next: {next.say} at{" "}
            <span className="font-semibold">{formatTime(next.at)}</span>
          </span>
          <span className="shrink-0 font-semibold">
            in {formatDrive(next.minutes)}
          </span>
        </p>
      )}
      {earlier > 0 && (
        <button
          type="button"
          aria-expanded={unfolded}
          className="flex min-h-11 cursor-pointer items-center gap-1.5 pl-[6.25rem] text-sm font-semibold underline-offset-4 hover:underline"
          onClick={() => setUnfolded(!unfolded)}
        >
          {unfolded ? "Hide" : "Show"} {earlierPlans} earlier today
          <Chevron className="size-4" aria-hidden />
        </button>
      )}
      <ol>
        {shown.slice(unfolded ? 0 : earlier).map((row) => (
          <li key={row.key} id={row.id} className="scroll-mt-28">
            {present?.nowAt === row.index && (
              <NowLine left={present.leftHere} />
            )}
            {row.node}
          </li>
        ))}
        {present?.nowAt === rows.length && (
          <li>
            <NowLine left={present.leftHere} />
          </li>
        )}
      </ol>
    </>
  );
}

/** The present: a marker on the path, and how long is left where you are. */
function NowLine({ left }: { left: number | null }) {
  return (
    <div
      className={`${ROW_PATH} ${ROW_COLUMNS} items-center pb-3 text-sm font-semibold text-brand`}
    >
      <span className="text-right">Now</span>
      <span className="flex justify-center">
        <span className="relative size-3 rounded-full bg-brand ring-4 ring-brand-soft" />
      </span>
      <span className="flex items-center gap-2">
        <span className="h-0.5 min-w-4 flex-1 rounded-full bg-brand" />
        {left !== null && <span>{formatDrive(left)} left here</span>}
      </span>
    </div>
  );
}
