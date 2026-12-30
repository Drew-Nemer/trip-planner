import type { Ride } from "@/features/travel/rides";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import type { TripCheckKind, TripFinding } from "./finding";
import { apart, type GoersOf } from "./goers";
import { dayStart, isFirm, spanOf, toClock, toMinutes } from "./slots";

/** What a check says about a plan that begins too soon after another. */
const TOO_SOON = new Set<TripCheckKind>([
  "clash",
  "missed",
  "tight",
  "ready",
  "close",
]);

/**
 * Being a few minutes late is let off, and so is anything the traveller calls
 * fine. Nothing then says that the plan before runs too long, so the way to
 * the next can't begin in the middle of it: it begins once that plan is over.
 * Where the lateness is said, the time they should have left stays.
 */
export function asLetOff(
  plans: Activity[],
  timings: ReadonlyMap<string, PlanTiming>,
  findings: Pick<TripFinding, "kind" | "on">[],
  goersOf: GoersOf,
  /** How long a ride takes that has no time to get in. */
  rides: ReadonlyMap<string, Ride> = new Map(),
): Map<string, PlanTiming> {
  const said = new Set(
    findings.filter(({ kind }) => TOO_SOON.has(kind)).map(({ on }) => on),
  );
  const firm = plans.filter(isFirm);
  /** When a plan is over. An estimated ride is, on the next five minutes. */
  const endOf = (plan: Activity): number | null => {
    const span = spanOf(plan);
    const ride = rides.get(plan.id);
    if (!span || span.end !== null || !ride) return span?.end ?? null;
    return Math.ceil((span.start + ride.minutes) / 5) * 5;
  };
  /** When whoever goes to a plan is done with what comes before it. */
  const freeFor = (plan: Activity): number => {
    const start = spanOf(plan)?.start ?? 0;
    const ends = firm
      .filter((other) => !apart(goersOf(other), goersOf(plan)))
      .filter((other) => (spanOf(other)?.start ?? start) < start)
      .flatMap((other) => endOf(other) ?? []);
    // One that goes on past the start is meant to: lunch on a day of skiing.
    return Math.max(0, ...ends.filter((end) => end <= start));
  };

  const shown = new Map(timings);
  for (const plan of firm) {
    const timing = timings.get(plan.id);
    if (!timing || said.has(plan.id)) continue;
    const free = freeFor(plan);
    const onceFree = (clock: string | null) =>
      clock && dayStart(plan.day) + toMinutes(clock) < free
        ? toClock(free)
        : clock;
    shown.set(plan.id, {
      ...timing,
      // A time to leave that was typed in is theirs.
      leaveBy: plan.leave_at ? timing.leaveBy : onceFree(timing.leaveBy),
      getReadyBy: onceFree(timing.getReadyBy),
    });
  }
  return shown;
}
