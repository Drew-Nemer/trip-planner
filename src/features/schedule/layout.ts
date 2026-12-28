import { byTime } from "@/features/itinerary/days";
import { planKind } from "@/features/itinerary/kinds";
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

/** The kinds that are a point in the day, by the word `planKind` gives. */
const POINTS = new Set(["Wake up", "Sleep"]);

/**
 * True for something that happens at a time and has no length of its own:
 * getting up, lights out, checking in or out. The calendar draws it as a
 * line at its time, not as an hour-long block. Giving it an end time makes
 * it a block again, so "Nap 2 to 3" still takes its hour. Getting ready and
 * packing take time, so they stay blocks.
 *
 * The Plan page is gaining the same question in `kinds.ts`; ask it there
 * once it is in, so the list and the calendar cannot drift apart.
 */
export function isMoment(activity: Activity): boolean {
  if (isStay(activity)) return true;
  if (activity.end_time) return false;
  return (
    activity.category === "lodging" || POINTS.has(planKind(activity).label)
  );
}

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
