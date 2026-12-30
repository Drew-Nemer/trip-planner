import {
  DAY_MINUTES,
  type PlanSlot,
  shifted,
  toClock,
  toMinutes,
} from "@/features/itinerary/slots";
import type { CalendarDay, CalendarPlan } from "./calendar-plan";

/** A plan on its way to another time: which one, and its new times. */
export type Move = {
  id: string;
  to: PlanSlot;
  /** When it is put back: the plan as it was there. */
  was?: Pick<CalendarPlan, "start" | "end" | "place" | "overAt">;
};

/** The times a plan gets when it is let go at this minute of this day. */
export function slotAt(
  plan: Pick<CalendarPlan, "slot">,
  day: string,
  start: number,
): PlanSlot {
  const { slot } = plan;
  const later = slot.start_time
    ? shifted(slot, start - toMinutes(slot.start_time))
    : null;
  return later
    ? { ...later, day }
    : { day, start_time: toClock(start), end_time: null, leave_at: null };
}

export const isSameSlot = (a: PlanSlot, b: PlanSlot) =>
  a.day === b.day &&
  a.start_time?.slice(0, 5) === b.start_time?.slice(0, 5) &&
  a.end_time?.slice(0, 5) === b.end_time?.slice(0, 5);

const placed = ({ start, place }: CalendarPlan) => start ?? place ?? 1e4;

/** From when to when a plan is drawn at its new hour. */
function timed(plan: CalendarPlan, to: PlanSlot) {
  const start = toMinutes(to.start_time ?? "0:0");
  const length = plan.end === null ? 60 : plan.end - (plan.start ?? 0);
  return {
    start,
    end: Math.min(start + length, DAY_MINUTES),
    overAt: null,
  };
}

/** The days as they are once these plans have moved, before that is saved. */
export function withMoves(days: CalendarDay[], moves: Move[]): CalendarDay[] {
  return moves.reduce((before, { id, to, was }) => {
    const plan = before
      .flatMap(({ plans }) => plans)
      .find(({ key }) => key === id);
    if (!plan) return before;
    const there: CalendarPlan = {
      ...plan,
      day: to.day,
      slot: to,
      ...(was
        ? {
            start: was.start,
            end: was.end,
            place: was.place,
            overAt: was.overAt,
          }
        : timed(plan, to)),
    };
    return before.map((day) => {
      const others = day.plans.filter(({ key }) => key !== id);
      if (day.day === to.day) {
        return {
          ...day,
          plans: [...others, there].sort((a, b) => placed(a) - placed(b)),
        };
      }
      return others.length === day.plans.length
        ? day
        : { ...day, plans: others };
    });
  }, days);
}
