import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { formatTime } from "@/lib/dates";

/** The three columns of a day: the time, the path, and what it is. */
export const ROW_COLUMNS =
  "grid grid-cols-[2.75rem_2.25rem_minmax(0,1fr)] gap-x-2.5";
/** The path that runs down the day, under the marks. */
export const ROW_PATH =
  "relative before:absolute before:inset-y-0 before:left-[calc(4.5rem-1px)] before:w-0.5 before:bg-line";
/** Lines a row's opened details up with its name. */
export const ROW_INDENT = "pl-[6.25rem]";

/**
 * One row of a day: its time, its mark on the path, and what it is. Every
 * row uses the same columns, so the times and the marks line up.
 */
export function DayRow({
  time,
  mark,
  children,
}: {
  /** The time column, usually a `RowTime`. */
  time?: ReactNode;
  mark?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={`${ROW_PATH} ${ROW_COLUMNS}`}>
      <div className="pt-1">{time}</div>
      <div className="relative flex justify-center pt-1">{mark}</div>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

/** Time to spare: the path goes dotted, and longer the more of it there is. */
export function Stretch({
  height,
  children,
}: {
  height: number;
  children?: ReactNode;
}) {
  return (
    <div
      className={`relative flex items-center before:absolute before:inset-y-0 before:left-[calc(4.5rem-1px)] before:border-l-2 before:border-dashed before:border-muted-foreground/40 ${ROW_INDENT}`}
      style={{ minHeight: height }}
    >
      {children && (
        <span className="as-typed py-2 text-sm text-muted-foreground">
          {children}
        </span>
      )}
    </div>
  );
}

/** "11:30" over "AM", so a column of times stays narrow. */
export function RowTime({
  at,
  quiet = false,
}: {
  at: string | null;
  /** For a line between plans, which speaks more softly than a plan. */
  quiet?: boolean;
}) {
  if (!at) {
    return (
      <span className="block pt-1 text-right text-xs leading-tight text-muted-foreground">
        Any time
      </span>
    );
  }
  const [clock, half] = formatTime(at).split(" ");
  return (
    <span className="block pt-0.5 text-right leading-tight tabular-nums">
      <span
        className={`block text-sm ${quiet ? "font-semibold text-muted-foreground" : "font-bold"}`}
      >
        {clock}
      </span>{" "}
      <span className="block text-xs font-medium text-muted-foreground">
        {half}
      </span>
    </span>
  );
}

/**
 * A plan's mark: a raised piece in its kind's colour. The colour lives here
 * and nowhere else on the row, so a day reads calmly and each kind can still
 * be found at a glance. A maybe is only the outline of a piece.
 */
export function PlanMark({
  icon: Icon,
  label,
  tint,
  maybe = false,
}: {
  icon: LucideIcon;
  label: string;
  /** A `tint-*` class. */
  tint: string;
  maybe?: boolean;
}) {
  return (
    <span
      className={`relative grid size-9 shrink-0 place-items-center rounded-[11px] ${tint} ${
        maybe ? "piece-outline" : "piece"
      }`}
    >
      <Icon
        className="size-5"
        fill="currentColor"
        fillOpacity={maybe ? 0.12 : 0.28}
        aria-label={label}
      />
    </span>
  );
}

/** A moment's mark: a small ring, since it takes no time of its own. */
export function MomentMark({
  icon: Icon,
  label,
  tint = "text-muted-foreground",
}: {
  icon: LucideIcon;
  /** Left out when the words beside it already say it. */
  label?: string;
  tint?: string;
}) {
  return (
    <span
      className={`relative mt-1 grid size-6 shrink-0 place-items-center rounded-full border-[1.5px] border-current/45 bg-background ${tint}`}
    >
      <Icon
        className="size-3.5"
        aria-label={label}
        aria-hidden={label ? undefined : true}
      />
    </span>
  );
}
