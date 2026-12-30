import { isReturn, isTimeIn } from "@/features/itinerary/kinds";
import type { Where } from "@/features/now/where";
import { hourOf } from "@/features/travel/arrival";
import {
  staysIn,
  USUAL_CHECK_IN,
  USUAL_CHECK_OUT,
} from "@/features/travel/base";
import { addMinutes, type Stamp, stampAt } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import type { Leaving } from "./leavings";
import { arrivalOf, type Reached, type Said } from "./steps";

/** Something to ask them: are they checked in, checked out, at that plan? */
export type Question = {
  step: Extract<Reached, "check-in" | "check-out" | "here">;
  plan: Activity;
  /** The day it is about, which its answer is kept under. */
  day: string;
  /** From when to when it is asked. */
  from: Stamp;
  until: Stamp;
  /**
   * From when on the phone can tell by itself, for whoever lets it say where
   * it is. Null when the map doesn't know the place they get to.
   */
  sees: Stamp | null;
};

/** How long each is asked, in minutes. After that it is gone by itself. */
const CHECK_IN_FOR = 4 * 60;
const CHECK_OUT_FOR = 90;
const ARRIVED_FOR = 60;
const THERE_FOR = 30;
/** A booked plan is asked about from just before it. */
const JUST_BEFORE = 5;
/** Once everything is in the bags, checking out can come a little sooner. */
const SOONER = 30;
/** A room is often ready before its time, and people are early for a plan. */
const ROOM_READY = 60;
const EARLY = 15;

const isBooked = ({ status, confirmation }: Activity) =>
  status === "booked" || (status === "planned" && !!confirmation);

const inMinutes = (day: string, minutes: number) =>
  addMinutes(stampAt(day, "00:00"), minutes);

const saidHere = (said: Said[], { id, day }: Activity) =>
  said.some(
    (one) => one.plan_id === id && one.leave_on === day && one.step === "here",
  );

export type AskFacts = {
  /** The plans of whoever is asked. */
  plans: Activity[];
  leavings: (Leaving & { done: boolean })[];
  /** What was said already. */
  said: Said[];
  now: Stamp;
  where: Pick<Where, "on">;
};

/** Every question of a day, whether it was answered or not. */
export function questionsOn(
  day: string,
  { plans, leavings, said }: Pick<AskFacts, "plans" | "leavings" | "said">,
): Question[] {
  const stays = staysIn(plans).filter((stay) => stay.end_day > stay.day);
  const leaving = leavings.find((one) => one.day === day);
  const ride = plans.find(({ id }) => id === leaving?.ride?.id);
  const arrives =
    ride?.category === "travel" && !saidHere(said, ride)
      ? arrivalOf(ride)
      : null;
  const asked = (
    step: Question["step"],
    plan: Activity,
    from: Stamp,
    minutes: number,
    sees: Stamp | null,
  ): Question => ({
    step,
    plan,
    day,
    from,
    until: addMinutes(from, minutes),
    sees,
  });

  const found: Question[] = [];

  const stay = stays.find((one) => one.day === day);
  const opens =
    stay &&
    (stay.start_time
      ? stampAt(day, stay.start_time)
      : inMinutes(day, USUAL_CHECK_IN));
  if (stay && opens) {
    // Nobody checks in before they are there.
    const from = arrives && arrives > opens ? arrives : opens;
    const sees = addMinutes(opens, -ROOM_READY);
    found.push(asked("check-in", stay, from, CHECK_IN_FOR, sees));
  }

  const left = stays.find((one) => one.end_day === day);
  if (left && leaving) {
    const by = leaving.by
      ? stampAt(day, leaving.by)
      : inMinutes(day, USUAL_CHECK_OUT);
    const from = leaving.done ? addMinutes(by, -SOONER) : by;
    found.push(asked("check-out", left, from, CHECK_OUT_FOR, by));
  }

  for (const plan of plans) {
    const hour = hourOf(plan);
    if (plan.day !== day || !hour || !isBooked(plan)) continue;
    if (plan.category === "lodging" || isReturn(plan) || isTimeIn(plan)) {
      continue;
    }
    if (plan.category !== "travel") {
      const start = stampAt(day, hour);
      const from = addMinutes(start, -JUST_BEFORE);
      const sees = addMinutes(start, -EARLY);
      found.push(asked("here", plan, from, JUST_BEFORE + THERE_FOR, sees));
      continue;
    }
    const from = arrivalOf(plan);
    // Being checked in says that they arrived.
    if (from && !(opens && from >= opens)) {
      // Its pin is where the train leaves from.
      found.push(asked("here", plan, from, ARRIVED_FOR, null));
    }
  }
  return found.sort((a, b) => a.from.localeCompare(b.from));
}

/** The same for as long as it is the same question. */
export const idOf = ({ step, plan, day }: Question) =>
  `${step}-${plan.id}-${day}`;

/** Whether nobody needs to ask any more, since something they said tells. */
export function isAnswered(
  { step, plan, day }: Question,
  { plans, leavings, said }: Pick<AskFacts, "plans" | "leavings" | "said">,
): boolean {
  if (plan.status === "done") return true;
  if (step === "here") return saidHere(said, plan);
  const today = said.filter(({ leave_on }) => leave_on === day);
  // Two rooms are one question.
  if (today.some((one) => one.step === step)) return true;
  if (step === "check-in") return false;
  // On the train, or in the next hotel, they are out of the room.
  const ride = leavings.find((one) => one.day === day)?.ride?.id;
  const next = plans.filter(({ category }) => category === "lodging");
  return today.some(
    (one) =>
      one.plan_id === ride ||
      (one.step === "check-in" && next.some(({ id }) => id === one.plan_id)),
  );
}

/**
 * The one thing to ask them now, or null. Only the day's latest question
 * counts: nobody is asked about the room from the ski slope. Not answering it
 * costs nothing, since it goes away by itself.
 */
export function questionAt(facts: AskFacts): Question | null {
  const { now, where } = facts;
  const today = now.slice(0, 10);
  const latest = questionsOn(today, facts).findLast(({ from }) => from <= now);
  if (!latest || now >= latest.until || isAnswered(latest, facts)) return null;
  if (latest.step === "here") return latest;
  // Not about a room in the middle of a lesson, nor about the next one while
  // they are still on the way to it.
  const isBusy = where.on.some(({ plan, isGuess }) =>
    plan.category === "travel"
      ? latest.step === "check-in" && !saidHere(facts.said, plan)
      : !isGuess,
  );
  return isBusy ? null : latest;
}
