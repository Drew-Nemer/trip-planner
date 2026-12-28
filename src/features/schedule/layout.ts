import { byTime } from "@/features/itinerary/days";
import { isMoment } from "@/features/itinerary/kinds";
import type { Activity } from "@/lib/database.types";
import { addDays } from "@/lib/dates";

/** How much of the trip the calendar shows at once. */
export const VIEWS = {
  day: { label: "Day", days: 1 },
  "3days": { label: "3 days", days: 3 },
  week: { label: "Week", days: 7 },
  trip: { label: "Trip", days: null },
} as const;

export type View = keyof typeof VIEWS;

export const VIEW_VALUES = Object.keys(VIEWS) as View[];

export function isView(value: string | undefined): value is View {
  return value !== undefined && value in VIEWS;
}

/**
 * The days a view shows. `from` is the first one; a whole-trip view always
 * shows every day that has something on it. A week runs on past the end of
 * the trip, the way a calendar does.
 */
export function daysShown(
  view: View,
  from: string,
  allDays: string[],
): string[] {
  const count = VIEWS[view].days;
  if (count === null) return allDays;
  return Array.from({ length: count }, (_, index) => addDays(from, index));
}

/** A stretch of one day, in minutes after midnight. */
export type Span = { start: number; end: number };

const DAY_END = 24 * 60;
/** A plan with no end time is drawn this long. */
const USUAL_LENGTH = 60;
/** A moment is a line at its time, given just enough room to read. */
const MOMENT = 20;

/** "14:30:00" is 870. */
export function minutesOf(time: string): number {
  const [hours, minutes] = time.split(":");
  return Number(hours) * 60 + Number(minutes);
}

const isStay = (activity: Activity) =>
  activity.category === "lodging" && activity.end_day !== null;

/**
 * When a plan sits on a day's hours, or null when it has no time there.
 * A stay is two moments, days apart: checking in on its first day and
 * checking out on its last.
 */
export function spanOn(activity: Activity, day: string): Span | null {
  if (isStay(activity)) {
    const time = activity.day === day ? activity.start_time : activity.end_time;
    const onDay = activity.day === day || activity.end_day === day;
    if (!onDay || !time) return null;
    const start = minutesOf(time);
    return { start, end: Math.min(start + MOMENT, DAY_END) };
  }
  if (activity.day !== day || !activity.start_time) return null;
  const start = minutesOf(activity.start_time);
  if (isMoment(activity)) {
    return { start, end: Math.min(start + MOMENT, DAY_END) };
  }
  const stated = activity.end_time ? minutesOf(activity.end_time) : null;
  // An end before the start means it runs past midnight.
  const end =
    stated === null ? start + USUAL_LENGTH : stated >= start ? stated : DAY_END;
  return { start, end: Math.min(Math.max(end, start + 15), DAY_END) };
}

export type Placed<T> = T & {
  /** Which side-by-side column it takes, from 0. */
  column: number;
  /** How many columns its group of overlapping blocks is split into. */
  columns: number;
};

/**
 * Sets overlapping blocks side by side, the way a calendar does: each goes
 * in the first column that is free, and every block in a tangle of overlaps
 * shares the same number of columns.
 */
export function sideBySide<T extends Span>(blocks: T[]): Placed<T>[] {
  const sorted = [...blocks].sort((a, b) => a.start - b.start || b.end - a.end);
  const placed: Placed<T>[] = [];
  let group: Placed<T>[] = [];
  let groupEnd = -1;
  let columnEnds: number[] = [];

  const close = () => {
    for (const block of group) block.columns = columnEnds.length;
    placed.push(...group);
    group = [];
    columnEnds = [];
  };

  for (const block of sorted) {
    if (group.length > 0 && block.start >= groupEnd) close();
    let column = columnEnds.findIndex((end) => end <= block.start);
    if (column === -1) column = columnEnds.length;
    columnEnds[column] = block.end;
    groupEnd = Math.max(groupEnd, block.end);
    group.push({ ...block, column, columns: 1 });
  }
  close();
  return placed;
}

/** Where a block goes in a column too narrow to split. */
export type Piled<T> = T & {
  /** Its top and foot, in minutes after midnight like a span. */
  top: number;
  foot: number;
  /** How much of it stays in sight, before the next one covers it. */
  inSight: number;
  /** How many columns must fit before it moves back beside the others. */
  splitsAt: number;
  /** No room for it in the pile: it is listed behind "+2 more". */
  folded: boolean;
};

/**
 * The same blocks for a narrow column, where splitting it would leave no
 * room to read. Each keeps the full width and its own hour, lying over the
 * end of the one before. Where that would cover a name, it slides down just
 * far enough, and a fourth at the same hour is folded away.
 */
export function pile<T extends Span & { moment: boolean }>(
  blocks: Placed<T>[],
  /** How many minutes tall a name and its time are. */
  strip: number,
): Piled<Placed<T>>[] {
  const piled: Piled<Placed<T>>[] = [];
  let last: Piled<Placed<T>> | null = null;
  for (const block of blocks) {
    const tangled = block.columns > 1;
    const length = block.end - block.start;
    const needs = block.moment ? MOMENT : tangled ? strip : length;
    const free = last ? last.top + last.inSight : 0;
    const top = Math.max(block.start, free);
    const moved = top > block.start;
    const folded = moved && top - block.start > strip * 2;
    const next: Piled<Placed<T>> = {
      ...block,
      top,
      foot: Math.max(block.end, top + needs),
      inSight: Math.min(needs, strip),
      splitsAt: tangled ? block.columns : moved && last ? last.splitsAt : 1,
      folded,
    };
    piled.push(next);
    if (!folded) last = next;
  }
  // Now that every top is known: what shows of each is what the next leaves.
  const shown = piled.filter((block) => !block.folded);
  shown.forEach((block, index) => {
    const after = shown[index + 1];
    block.inSight =
      Math.min(block.foot, after ? after.top : block.foot) - block.top;
  });
  return piled;
}

/** What was folded away, by the last block still in sight above it. */
export function foldsOf<T extends { folded: boolean }>(
  piled: T[],
): { under: T; blocks: T[] }[] {
  const folds: { under: T; blocks: T[] }[] = [];
  let under: T | null = null;
  for (const block of piled) {
    if (!block.folded) under = block;
    else if (under) {
      const fold = folds.find((known) => known.under === under);
      if (fold) fold.blocks.push(block);
      else folds.push({ under, blocks: [block] });
    }
  }
  return folds;
}

export type PlanBlock = Span & {
  key: string;
  activity: Activity;
  /** True for the check-out end of a stay. */
  leaving: boolean;
  /** True for a point in time, drawn as a line: see `isMoment`. */
  moment: boolean;
  /** When to set off for it, if that is known and earlier than its start. */
  leaveAt: number | null;
};

export type DayPlans = {
  day: string;
  /** Plans with a time, set side by side where they overlap. */
  timed: Placed<PlanBlock>[];
  /** Plans with no time yet, maybes included, in the order of the Plan page. */
  anyTime: Activity[];
  /** Where the travellers sleep tonight. */
  staying: Activity[];
};

/** One day of the calendar: what has an hour, what does not, and the bed. */
export function layOutDay(
  day: string,
  activities: Activity[],
  leaveBy: (activityId: string) => string | null = () => null,
): DayPlans {
  const blocks: PlanBlock[] = [];
  const anyTime: Activity[] = [];
  for (const activity of [...activities].sort(byTime)) {
    if (activity.status === "skipped") continue;
    const span = spanOn(activity, day);
    const leaving = isStay(activity) && activity.day !== day;
    if (span && activity.status !== "idea") {
      const leave = leaving ? null : leaveBy(activity.id);
      const leaveAt = leave ? minutesOf(leave) : null;
      blocks.push({
        ...span,
        key: leaving ? `${activity.id}:out` : activity.id,
        activity,
        leaving,
        moment: isMoment(activity),
        leaveAt: leaveAt !== null && leaveAt < span.start ? leaveAt : null,
      });
    } else if (activity.day === day) {
      anyTime.push(activity);
    }
  }
  return {
    day,
    timed: sideBySide(blocks),
    anyTime,
    staying: activities.filter(
      (activity) =>
        isStay(activity) &&
        activity.day <= day &&
        day < (activity.end_day as string),
    ),
  };
}

export type WearBlock = Span & {
  key: string;
  outfitId: string;
  /** The plans it is worn for across this stretch, in time order. */
  planIds: string[];
};

/**
 * What one person wears through a day, as stretches of time. A look worn
 * for plans that follow each other is one stretch from the first to the
 * last, so skiing and the lunch after it show as a single ski outfit. A
 * stretch ends when the next dressed plan is in something else.
 */
export function wearBlocks(
  plans: PlanBlock[],
  /** The outfits this person wears for a plan. */
  wornFor: (activityId: string) => string[],
): Placed<WearBlock>[] {
  const done: WearBlock[] = [];
  const open = new Map<string, WearBlock>();
  for (const plan of [...plans].sort((a, b) => a.start - b.start)) {
    if (plan.leaving) continue;
    const outfits = wornFor(plan.activity.id);
    if (outfits.length === 0) continue;
    for (const [outfitId, block] of open) {
      if (!outfits.includes(outfitId)) {
        done.push(block);
        open.delete(outfitId);
      }
    }
    for (const outfitId of outfits) {
      const block = open.get(outfitId);
      if (block) {
        block.end = Math.max(block.end, plan.end);
        block.planIds.push(plan.activity.id);
      } else {
        open.set(outfitId, {
          key: `${outfitId}:${plan.activity.id}`,
          outfitId,
          start: plan.start,
          end: plan.end,
          planIds: [plan.activity.id],
        });
      }
    }
  }
  return sideBySide([...done, ...open.values()]);
}

/** Whether a moment-or-longer stretch falls inside any of the others. */
export function covered(span: Span, by: Span[]): boolean {
  return by.some(
    (other) => other.start <= span.start && span.start < other.end,
  );
}

/**
 * The half hour at a point down a day's column, from 0 at its top to 1 at
 * its foot: where a tap on free time starts a plan.
 */
export function timeAt(
  along: number,
  fromHour: number,
  toHour: number,
): string {
  const halves = Math.floor((toHour - fromHour) * 2 * along);
  const last = (toHour - fromHour) * 2 - 1;
  const minutes = fromHour * 60 + Math.min(Math.max(halves, 0), last) * 30;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/**
 * The hours the grid runs from and to. It always covers an ordinary day,
 * and stretches for an early train or a late dinner.
 */
export function hoursShown(spans: Span[]): { from: number; to: number } {
  const earliest = Math.min(...spans.map((span) => span.start), 9 * 60);
  const latest = Math.max(...spans.map((span) => span.end), 20 * 60);
  return {
    from: Math.max(Math.floor(earliest / 60) - 1, 0),
    to: Math.min(Math.ceil(latest / 60) + 1, 24),
  };
}

/** "9 AM", "12 PM": the label beside an hour line. */
export function hourLabel(hour: number): string {
  const suffix = hour % 24 < 12 ? "AM" : "PM";
  return `${hour % 12 === 0 ? 12 : hour % 12} ${suffix}`;
}
