import { waitBetween } from "@/features/travel/legs";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { dayList, gapHeight } from "./day-list";
import { isMoment } from "./kinds";

/** What the app writes between one plan and the next. Times are "HH:MM". */
export type Glue = {
  /** Time to spare before the plan, or before getting ready or leaving for it. */
  free: {
    minutes: number;
    /** False when the plan before has no end time, so this is a guess. */
    known: boolean;
    /** How tall to draw it, so a long wait looks long. */
    height: number;
    /** A plan that day with no time yet, which would fit here. */
    roomFor: string | null;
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
/** Room enough to suggest putting another plan in it. */
const ROOM = 60;

function toMinutes(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
}

/**
 * Works out what goes above each plan of one day: how long is free, when to
 * get ready and when to leave. `plans` are the ones that are happening, so
 * maybes take up no time.
 */
export function glueFor(
  plans: Activity[],
  timings: Map<string, PlanTiming>,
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
    own.wait = waitBetween(plans[index - 1], plan);
    own.leaveAt = timing?.leaveBy ?? null;
    own.readyAt = timing?.getReadyBy ?? null;
    own.changing = timing?.changing ?? false;
  }

  const { rows, anytime } = dayList(
    plans.map((plan) => ({
      ...plan,
      // Getting up takes no time, and neither does checking in.
      category: isMoment(plan) ? ("lodging" as const) : plan.category,
    })),
  );
  let before: { endMin: number; known: boolean; title: string } | null = null;
  for (const row of rows) {
    if (row.type === "overlap") {
      const [first, second] = row.planIds;
      above(second).overlap = {
        minutes: row.minutes,
        title: plans.find((plan) => plan.id === first)?.title ?? "",
      };
      continue;
    }
    if (row.type === "gap") continue;
    const own = above(row.id);
    if (before && own.wait === null && !own.overlap) {
      const until = own.readyAt ?? own.leaveAt;
      const spare = (until ? toMinutes(until) : row.startMin) - before.endMin;
      if (spare >= SMALLEST_FREE) {
        own.free = {
          minutes: spare,
          known: before.known,
          height: gapHeight(spare),
          roomFor: null,
        };
      }
      const short = own.leaveAt
        ? before.endMin - toMinutes(own.leaveAt)
        : Number.NEGATIVE_INFINITY;
      if (before.known && short > 0) {
        own.late = { minutes: short, title: before.title };
      }
    }
    if (!before || row.endMin >= before.endMin) {
      before = {
        endMin: row.endMin,
        known: row.endKnown,
        title: row.plan.title,
      };
    }
  }

  // The day's longest stretch is where a plan with no time yet would go, so
  // it is not called free without a word about that plan.
  const waiting = anytime.filter((plan) => plan.status !== "done");
  const longest = [...glue.values()]
    .map((own) => own.free)
    .filter((free) => free !== null)
    .sort((a, b) => b.minutes - a.minutes)[0];
  if (longest && longest.minutes >= ROOM && waiting.length > 0) {
    longest.roomFor =
      waiting.length === 1
        ? waiting[0].title
        : `${waiting.length} plans with no time yet`;
  }
  return glue;
}
