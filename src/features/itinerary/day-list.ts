/**
 * One day as a list to read down: each plan, the free time between two plans,
 * and a note where two plans clash. It is the shape every trip app reviewed
 * uses in place of an hour grid, and it answers "what is next, how long have
 * I got, and when do I leave" without anyone doing sums.
 *
 * Adapted from dayGLANCE (github.com/krelltunez/dayGLANCE, MIT, Copyright (c)
 * 2026 krelltunez): the builder that turns a day into plan, gap and overlap
 * rows and the stepped gap heights (`src/components/MobileListView.jsx`), the
 * lane packing for plans that overlap (`src/utils/intervalLanes.js`), and the
 * merging of busy stretches (`packages/agenda-core/src/dayOccupancy.js`).
 * See THIRD_PARTY_NOTICES.md. The travel and leave-by reading of a gap, and
 * the treatment of plans with no end time, are Tripkit's own.
 */
import { formatDrive } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";

export type DayListPlan = Pick<
  Activity,
  | "id"
  | "title"
  | "category"
  | "status"
  | "start_time"
  | "end_time"
  | "travel_minutes"
  | "leave_at"
>;

export type PlanRow<T> = {
  type: "plan";
  id: string;
  plan: T;
  startMin: number;
  /** When it is over. For a plan with no end time this is a guess: see `endKnown`. */
  endMin: number;
  /** False when the plan has no end time, so anything said about what follows is "about". */
  endKnown: boolean;
  /** Which column it takes when plans overlap, and how many columns that pile-up needs. */
  lane: number;
  laneCount: number;
};

export type GapRow = {
  type: "gap";
  id: string;
  fromMin: number;
  toMin: number;
  minutes: number;
  /** False when the plan before has no end time, so the free time is an estimate. */
  known: boolean;
  /** The journey to the next plan, when one is set on it. */
  travelMinutes: number | null;
  /** When to set off for the next plan, in minutes after midnight. */
  leaveByMin: number | null;
  /** True when the journey is longer than the gap that has to hold it. */
  tight: boolean;
  /** How tall to draw the gap, so a long wait looks long without filling the screen. */
  height: number;
  /** Draw the line dashed: half an hour or more is open. */
  dashed: boolean;
};

export type OverlapRow = {
  type: "overlap";
  id: string;
  minutes: number;
  /** The plan that runs on, and the one that starts before it is over. */
  planIds: [string, string];
};

export type DayListRow<T> = PlanRow<T> | GapRow | OverlapRow;

export type DayList<T> = {
  rows: DayListRow<T>[];
  /** Firm plans with no time yet. */
  anytime: T[];
  /** Ideas nobody has decided on. */
  maybes: T[];
};

export type DayListOptions = {
  /** How long a plan with no end time is taken to last, in minutes. */
  usualLength?: number;
};

const DAY = 24 * 60;
/** A dinner or an afternoon out with no end time is taken to last this long. */
const USUAL_LENGTH = 90;
/** Free time shorter than this is not worth a row. */
const SMALLEST_GAP = 5;

function minutes(clock: string): number {
  const [hours, mins] = clock.split(":").map(Number);
  return hours * 60 + mins;
}

/** "17:05" for 1025, for the app's own time formatter. */
function clock(min: number): string {
  const capped = Math.max(0, Math.min(min, DAY - 1));
  return `${String(Math.floor(capped / 60)).padStart(2, "0")}:${String(capped % 60).padStart(2, "0")}`;
}

/** Stepped, as in dayGLANCE: 12, 20, 32, 48, 64 and 80 px for longer and longer gaps. */
export function gapHeight(gapMinutes: number): number {
  if (gapMinutes < 15) return 12;
  if (gapMinutes < 30) return 20;
  if (gapMinutes < 60) return 32;
  if (gapMinutes < 120) return 48;
  if (gapMinutes < 240) return 64;
  return 80;
}

/**
 * Hands each span a column so that overlapping ones sit side by side. Spans
 * must come sorted by start. A pile-up is counted on its own, so three plans
 * at noon do not thin a lone plan at four. Spans that only touch share a
 * column, and one with no length takes the whole width.
 */
export function assignLanes<S extends { startMin: number; endMin: number }>(
  spans: S[],
): (S & { lane: number; laneCount: number })[] {
  const out: (S & { lane: number; laneCount: number })[] = [];
  let cluster: { span: S; lane: number; solo: boolean }[] = [];
  let clusterEnd = Number.NEGATIVE_INFINITY;
  let laneEnds: number[] = [];

  const flush = () => {
    for (const { span, lane, solo } of cluster) {
      out.push({ ...span, lane, laneCount: solo ? 1 : laneEnds.length });
    }
    cluster = [];
    laneEnds = [];
  };

  for (const span of spans) {
    if (!(span.endMin > span.startMin)) {
      cluster.push({ span, lane: 0, solo: true });
      continue;
    }
    if (span.startMin >= clusterEnd) {
      flush();
      clusterEnd = span.endMin;
    } else {
      clusterEnd = Math.max(clusterEnd, span.endMin);
    }
    let lane = laneEnds.findIndex((end) => end <= span.startMin);
    if (lane === -1) lane = laneEnds.length;
    laneEnds[lane] = span.endMin;
    cluster.push({ span, lane, solo: false });
  }
  flush();
  return out;
}

/** Busy stretches joined wherever they touch or overlap. */
export function mergeSpans(
  spans: { startMin: number; endMin: number }[],
): { startMin: number; endMin: number }[] {
  const merged: { startMin: number; endMin: number }[] = [];
  for (const span of [...spans].sort((a, b) => a.startMin - b.startMin)) {
    const last = merged[merged.length - 1];
    if (last && span.startMin <= last.endMin) {
      last.endMin = Math.max(last.endMin, span.endMin);
    } else {
      merged.push({ startMin: span.startMin, endMin: span.endMin });
    }
  }
  return merged;
}

/**
 * Lays a day's plans out as rows. Ideas and skipped plans are set aside, and
 * so are plans with no time. A stay's check-in is a moment, not a span. A
 * plan with no end time is taken to last a while, but never past the start of
 * the plan after it, so a missing end time cannot invent a clash.
 */
export function dayList<T extends DayListPlan>(
  plans: T[],
  options: DayListOptions = {},
): DayList<T> {
  const usual = options.usualLength ?? USUAL_LENGTH;
  const maybes = plans.filter((plan) => plan.status === "idea");
  const firm = plans.filter(
    (plan) => plan.status !== "idea" && plan.status !== "skipped",
  );
  const anytime = firm.filter((plan) => !plan.start_time);
  const timed = firm
    .filter((plan) => plan.start_time)
    .map((plan) => ({ plan, startMin: minutes(plan.start_time as string) }))
    .sort((a, b) => a.startMin - b.startMin);

  const spans = timed.map(({ plan, startMin }, index) => {
    const moment = plan.category === "lodging";
    const end = plan.end_time ? minutes(plan.end_time) : null;
    if (moment) return { plan, startMin, endMin: startMin, endKnown: true };
    if (end !== null) {
      // An end at or before the start runs past midnight: it fills the evening.
      return {
        plan,
        startMin,
        endMin: end > startMin ? end : DAY,
        endKnown: true,
      };
    }
    const next = timed[index + 1]?.startMin ?? DAY;
    const guess = Math.min(startMin + usual, DAY);
    return {
      plan,
      startMin,
      endMin: next > startMin ? Math.min(guess, next) : guess,
      endKnown: false,
    };
  });

  const rows: DayListRow<T>[] = [];
  let cursor: number | null = null;
  let lastToEnd: (typeof spans)[number] | null = null;

  for (const span of assignLanes(spans)) {
    if (cursor !== null && lastToEnd) {
      const gap = span.startMin - cursor;
      if (gap >= SMALLEST_GAP) {
        const travel = span.plan.travel_minutes;
        const leaveByMin = span.plan.leave_at
          ? minutes(span.plan.leave_at)
          : travel !== null
            ? span.startMin - travel
            : null;
        rows.push({
          type: "gap",
          id: `gap-${span.plan.id}`,
          fromMin: cursor,
          toMin: span.startMin,
          minutes: gap,
          known: lastToEnd.endKnown,
          travelMinutes: travel,
          leaveByMin,
          tight: travel !== null && travel > gap,
          height: gapHeight(gap),
          dashed: gap >= 30,
        });
      } else if (gap < 0) {
        // Only the time the two share: a lunch inside a spa day overlaps by
        // the length of the lunch, not by what is left of the spa day.
        const shared = Math.min(cursor, span.endMin) - span.startMin;
        if (shared >= 1) {
          rows.push({
            type: "overlap",
            id: `overlap-${span.plan.id}`,
            minutes: shared,
            planIds: [lastToEnd.plan.id, span.plan.id],
          });
        }
      }
    }
    rows.push({
      type: "plan",
      id: span.plan.id,
      plan: span.plan,
      startMin: span.startMin,
      endMin: span.endMin,
      endKnown: span.endKnown,
      lane: span.lane,
      laneCount: span.laneCount,
    });
    if (cursor === null || span.endMin >= cursor) {
      cursor = span.endMin;
      lastToEnd = span;
    }
  }

  return { rows, anytime, maybes };
}

/**
 * What to print in a gap. "2 hr 20 min free", "About 1 hr free" when the plan
 * before has no end time, and the leave-by when the next plan is a journey
 * away: "40 min free · leave by 6:35 PM, 18 min of travel".
 */
export function gapWords(gap: GapRow): string {
  const free = `${gap.known ? "" : "About "}${formatDrive(gap.minutes)} free`;
  if (gap.travelMinutes === null && gap.leaveByMin === null) return free;
  const leave =
    gap.leaveByMin !== null
      ? `leave by ${formatTime(clock(gap.leaveByMin))}`
      : null;
  const travel =
    gap.travelMinutes !== null
      ? `${formatDrive(gap.travelMinutes)} of travel`
      : null;
  const going = [leave, travel].filter(Boolean).join(", ");
  if (gap.tight) {
    return `${formatDrive(gap.minutes)} between them, and ${going}`;
  }
  return `${free} · ${going}`;
}

/** "Overlaps by 30 min". */
export function overlapWords(overlap: OverlapRow): string {
  return `Overlaps by ${formatDrive(overlap.minutes)}`;
}

/** How many rows are over at this time of day, for "Show 3 earlier" above the fold. */
export function earlierCount<T>(rows: DayListRow<T>[], nowMin: number): number {
  let count = 0;
  for (const row of rows) {
    if (row.type !== "plan") continue;
    if (row.endMin <= nowMin && row.startMin < nowMin) count += 1;
  }
  return count;
}

export type DayTotals = {
  plans: number;
  /** From the first plan's start to the last plan's end, or null on an empty day. */
  firstMin: number | null;
  lastMin: number | null;
  /** Minutes taken up by plans, with overlaps counted once. */
  busy: number;
  /** Minutes free between the first plan and the last. */
  free: number;
};

/** The day summed up: how many plans, from when to when, and how much is free between them. */
export function dayTotals<T>(rows: DayListRow<T>[]): DayTotals {
  const plans = rows.filter((row): row is PlanRow<T> => row.type === "plan");
  if (plans.length === 0) {
    return { plans: 0, firstMin: null, lastMin: null, busy: 0, free: 0 };
  }
  const merged = mergeSpans(plans);
  const firstMin = merged[0].startMin;
  const lastMin = merged[merged.length - 1].endMin;
  const busy = merged.reduce(
    (sum, span) => sum + span.endMin - span.startMin,
    0,
  );
  return {
    plans: plans.length,
    firstMin,
    lastMin,
    busy,
    free: lastMin - firstMin - busy,
  };
}

/** "4 plans, 9 AM to 8 PM, 3 hr 10 min free between them." */
export function dayTotalsLine(totals: DayTotals): string {
  if (
    totals.plans === 0 ||
    totals.firstMin === null ||
    totals.lastMin === null
  ) {
    return "Nothing has a time yet.";
  }
  const count = totals.plans === 1 ? "1 plan" : `${totals.plans} plans`;
  const span =
    totals.lastMin > totals.firstMin
      ? `${formatTime(clock(totals.firstMin))} to ${formatTime(clock(totals.lastMin))}`
      : `at ${formatTime(clock(totals.firstMin))}`;
  const free =
    totals.free >= SMALLEST_GAP
      ? `, ${formatDrive(totals.free)} free between them`
      : "";
  return `${count}, ${span}${free}.`;
}
