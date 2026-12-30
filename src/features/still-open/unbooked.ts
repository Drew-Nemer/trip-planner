import type { ReadPlan } from "@/features/confirmations/read";
import { planKind } from "@/features/itinerary/kinds";
import { toMinutes } from "@/features/itinerary/slots";
import { isUnnamed } from "@/features/stay/fill";
import type { Activity } from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import { isGuess } from "./fill-plan";
import { isGeneral, shareAWord } from "./names";

type There = Pick<
  Activity,
  | "id"
  | "title"
  | "category"
  | "status"
  | "confirmation"
  | "day"
  | "end_day"
  | "start_time"
  | "end_time"
  | "place_at"
  | "on_shelf"
>;

/** Typed as the time it leaves, and it was the one it gets in, or a guess. */
const NEAR = 3 * 60;

/** Minutes between two plans on one day, or 0 when one has no time yet. */
function apartBy(plan: There, read: ReadPlan): number {
  const at = [plan.start_time, plan.end_time].filter((time) => time !== null);
  const other = [read.start_time, read.end_time].filter(
    (time) => time !== null,
  );
  const typed = at.length > 0 ? at.map(toMinutes) : [plan.place_at];
  const gaps = typed.flatMap((one) =>
    one === null ? [] : other.map((time) => Math.abs(one - toMinutes(time))),
  );
  return gaps.length > 0 ? Math.min(...gaps) : 0;
}

function isFor(plan: There, read: ReadPlan): boolean {
  if (plan.category !== read.category || read.day === null) return false;
  if (plan.category === "lodging") {
    const out = (stay: { day: string; end_day: string | null }) =>
      stay.end_day ?? addDays(stay.day, 1);
    const shareANight =
      plan.day < out({ ...read, day: read.day }) && read.day < out(plan);
    return (
      shareANight &&
      (isUnnamed(plan.title) || shareAWord(plan.title, read.title))
    );
  }
  if (plan.day !== read.day) return false;
  if (plan.category === "travel") {
    return (
      planKind(plan).label === planKind(read).label &&
      apartBy(plan, read) <= NEAR
    );
  }
  if (shareAWord(plan.title, read.title)) return true;
  return (
    plan.category === "food" &&
    isGeneral(plan.title) &&
    apartBy(plan, read) <= NEAR
  );
}

/**
 * The plan that a confirmation is for, when it is on the trip already and only
 * not booked: "Coach to the mountains" for the bus ticket of that day. Without
 * this a booking read from a paste or an email would stand beside it a second
 * time. When in doubt there is none, because a plan can be taken out with one
 * tap, and one that was overwritten is hard to see.
 */
export function unbookedFor<Plan extends There>(
  plans: Plan[],
  read: ReadPlan,
  /** The plan it was looked for from. */
  wanted: string | null = null,
): Plan | null {
  const open = plans.filter((plan) => isGuess(plan) && !plan.on_shelf);
  const fitting = open.filter((plan) => isFor(plan, read));
  return (
    fitting.find(({ id }) => id === wanted) ??
    fitting.toSorted((a, b) => apartBy(a, read) - apartBy(b, read))[0] ??
    null
  );
}
