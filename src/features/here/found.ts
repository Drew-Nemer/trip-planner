import {
  type AskFacts,
  idOf,
  isAnswered,
  type Question,
  questionsOn,
} from "@/features/leaving/asking";
import { leavingAt } from "@/features/leaving/leavings";
import type { Where } from "@/features/now/where";
import { TRAVEL_MODES } from "@/features/travel/modes";
import { addMinutes } from "@/lib/clock";
import { type Fix, isAt, isAway, pinOf } from "./fix";

export type FoundFacts = Omit<AskFacts, "where"> & {
  where: Pick<Where, "next">;
  /** The town a day is spent in. A pin on that is no address. */
  townOn: (day: string) => string | undefined;
};

/** How long before leaving it is worth knowing where they are. */
const WAY_WITHIN = 3 * 60;

/** What the phone can tell by itself right now, for as long as nobody has. */
function seen(facts: FoundFacts): Question[] {
  const { now, townOn } = facts;
  const today = now.slice(0, 10);
  return questionsOn(today, facts).filter(
    (one) =>
      one.sees !== null &&
      one.sees <= now &&
      now < one.until &&
      pinOf(one.plan, townOn(today)) !== null &&
      !isAnswered(one, facts),
  );
}

/** What was answered today already, by anyone, on any phone. */
export function answeredOn(day: string, facts: FoundFacts): string[] {
  return questionsOn(day, facts)
    .filter((one) => isAnswered(one, facts))
    .map(idOf);
}

/** Where the room is that they leave on a day, where the map knows it. */
export function roomLeftOn(
  day: string,
  { plans, townOn }: Pick<FoundFacts, "plans" | "townOn">,
) {
  const room = plans.find(
    ({ category, end_day }) => category === "lodging" && end_day === day,
  );
  return room ? pinOf(room, townOn(room.day)) : null;
}

/** Checked out, the last look is on their screen until they are far away. */
function isLookingBack(facts: FoundFacts): boolean {
  const { now, leavings, said } = facts;
  const shown = leavingAt(leavings, now);
  if (shown?.when !== "day") return false;
  const { day } = shown.leaving;
  return (
    leavings.some((one) => one.day === day && !one.done) &&
    said.some((one) => one.step === "check-out" && one.leave_on === day) &&
    roomLeftOn(day, facts) !== null
  );
}

/**
 * Whether knowing where they are is any use now. The rest of the time the
 * phone isn't asked at all, which spares its battery.
 */
export function wantsHere(facts: FoundFacts): boolean {
  const { now, where, townOn } = facts;
  if (seen(facts).length > 0 || isLookingBack(facts)) return true;
  const { next } = where;
  return Boolean(
    next?.leaveAt &&
      next.timing &&
      TRAVEL_MODES[next.timing.mode].ownPace &&
      addMinutes(next.leaveAt, -WAY_WITHIN) <= now &&
      pinOf(next.plan, townOn(next.plan.day)),
  );
}

/**
 * What being where they are says: at the hotel around check-in, away from it
 * once they have to be out, at a booked place around its time. `isPast` tells
 * what was said today and taken back since, which stays theirs to say.
 */
export function foundAt(
  here: Fix | null,
  facts: FoundFacts,
  isPast: (id: string) => boolean = () => false,
): Question | null {
  if (!here) return null;
  const found = seen(facts).find((one) => {
    const pin = pinOf(one.plan, facts.townOn(one.day));
    if (!pin || isPast(idOf(one))) return false;
    return one.step === "check-out" ? isAway(here, pin) : isAt(here, pin);
  });
  return found ?? null;
}
