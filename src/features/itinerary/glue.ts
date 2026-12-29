import { waitBetween } from "@/features/travel/legs";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { dayList, type PlanRow } from "./day-list";
import { apart, EVERYONE, type GoersOf } from "./goers";
import { isMoment } from "./kinds";

/** What the app writes between one plan and the next. Times are "HH:MM". */
export type Glue = {
  /** Time to spare before the plan, or before getting ready or leaving for it. */
  free: {
    minutes: number;
    /** False when the plan before has no end time, so this is a guess. */
    known: boolean;
  } | null;
  /** Between two legs of a journey: from one arriving to the next leaving. */
  wait: number | null;
  /** The plan before runs on into this one. */
  overlap: { minutes: number; title: string } | null;
  readyAt: string | null;
  /** True when that is a change of outfit, not the day's first getting ready. */
  changing: boolean;
  leaveAt: string | null;
  /** The plan before is still going when it is time to leave. */
  late: { minutes: number; title: string } | null;
};

/** Less time to spare than this is not worth a line. */
const SMALLEST_FREE = 15;

function toMinutes(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
}

/**
 * Works out what goes above each plan of one day: how long is free, when to
 * get ready and when to leave. `plans` are the ones that are happening, so
 * maybes take up no time. Two plans that are for different people can run
 * side by side, so neither is late for the other.
 */
export function glueFor(
  plans: Activity[],
  timings: Map<string, PlanTiming>,
  goersOf: GoersOf = EVERYONE,
): Map<string, Glue> {
  const glue = new Map<string, Glue>();
  const above = (id: string) => {
    let found = glue.get(id);
    if (!found) {
      found = {
        free: null,
        wait: null,
        overlap: null,
        readyAt: null,
        changing: false,
        leaveAt: null,
        late: null,
      };
      glue.set(id, found);
    }
    return found;
  };

  for (const [index, plan] of plans.entries()) {
    if (plan.status === "skipped") continue;
    const timing = timings.get(plan.id);
    const own = above(plan.id);
    const previous = plans[index - 1];
    own.wait =
      previous && apart(goersOf(previous), goersOf(plan))
        ? null
        : waitBetween(previous, plan);
    own.leaveAt = timing?.leaveBy ?? null;
    own.readyAt = timing?.getReadyBy ?? null;
    own.changing = timing?.changing ?? false;
  }

  const { rows } = dayList(
    plans.map((plan) => ({
      ...plan,
      // Getting up takes no time, and neither does checking in.
      category: isMoment(plan) ? ("lodging" as const) : plan.category,
    })),
  );
  const earlier: PlanRow<Activity>[] = [];
  for (const row of rows) {
    if (row.type !== "plan") continue;
    const own = above(row.id);
    // Whoever is at something else is not running late for this.
    const before = lastToEnd(
      earlier.filter(({ plan }) => !apart(goersOf(plan), goersOf(row.plan))),
    );
    const shared = before
      ? Math.min(before.endMin, row.endMin) - row.startMin
      : 0;
    if (before && shared >= 1) {
      own.overlap = { minutes: shared, title: before.plan.title };
    } else if (before && own.wait === null) {
      const short = own.leaveAt
        ? before.endMin - toMinutes(own.leaveAt)
        : Number.NEGATIVE_INFINITY;
      if (before.endKnown && short > 0) {
        own.late = { minutes: short, title: before.plan.title };
      }
    }
    // Time is only free when nobody is at anything.
    const last = lastToEnd(earlier);
    if (last && own.wait === null && !own.overlap) {
      const until = own.readyAt ?? own.leaveAt;
      const spare = (until ? toMinutes(until) : row.startMin) - last.endMin;
      if (spare >= SMALLEST_FREE) {
        own.free = { minutes: spare, known: last.endKnown };
      }
    }
    earlier.push(row);
  }
  return glue;
}

/** The one that goes on longest, or the later of two that end together. */
function lastToEnd(rows: PlanRow<Activity>[]): PlanRow<Activity> | undefined {
  return rows.reduce<PlanRow<Activity> | undefined>(
    (last, row) => (last && last.endMin > row.endMin ? last : row),
    undefined,
  );
}
