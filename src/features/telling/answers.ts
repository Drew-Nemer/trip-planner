/**
 * Answers what is asked of the trip, from what is on it. Short, and never a
 * guess: what isn't known is said to be missing.
 */
import { readDay } from "@/features/add-plan/day-in-line";
import { looseTimeStart, partOfDay } from "@/features/itinerary/loose-time";
import { toMinutes } from "@/features/itinerary/slots";
import { partOf, placeInDay } from "@/features/outfits/place";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { PlanTiming } from "@/features/travel/timing";
import type { Activity, PackingItem } from "@/lib/database.types";
import {
  formatMonthDay,
  formatShortDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { plansMeant } from "./called";
import type { Facts } from "./facts";
import { type Ask, askOf } from "./questions";
import { plainTimes } from "./spoken";
import type { Told } from "./steps";
import { targetsFor, wearingIn } from "./told-looks";
import { meantThings, named } from "./told-things";
import { namesOf } from "./words";

/** When to leave for each plan. Only asked for when that is the question. */
export type LeaveTimes = () => Promise<Map<string, PlanTiming>>;

const MOST_NAMED = 6;
const MOST_PLANS = 3;

const lines = (parts: (string | null)[]) => parts.filter(Boolean).join("\n");
/** A plan alone says where it stands in its day. */
const NO_PLACE = { day_place: null, time_of_day: null };
const isOn = ({ status }: Activity) => status !== "skipped";

const whenIs = (plan: Activity) => {
  const day = formatShortDay(plan.day);
  if (plan.start_time) {
    const until = !plan.end_day && plan.end_time;
    return `${day}, ${formatTime(plan.start_time)}${until ? ` to ${formatTime(until)}` : ""}`;
  }
  const part = partOfDay(plan)?.toLowerCase();
  return part ? `${day}, ${part}` : `${day}, no time yet`;
};

/** The plans a name means, or in words that there is none. */
function plansIn(what: string, { plans, around }: Facts): Activity[] | string {
  const on = plans.filter(isOn);
  const [, way] = what.match(/^check(?:ing)?[- ]?(in|out)\b/i) ?? [];
  const found = way
    ? on.filter(({ category }) => category === "lodging")
    : plansMeant(what.replace(/^(?:the|my|our) /i, ""), on, around);
  return found.length > 0
    ? found.slice(0, MOST_PLANS)
    : `Nothing on your plan is called “${what.replace(/^(?:the|my|our) /i, "")}”.`;
}

const forEach = (
  what: string,
  facts: Facts,
  say: (plan: Activity) => string,
) => {
  const found = plansIn(what, facts);
  return typeof found === "string" ? found : lines(found.map(say));
};

/** Hers and what they share, or everyone's when nobody is said to have it. */
function left({ things, me, who }: Facts): string {
  const owner = me ?? (who === EACH_PERSON ? null : who);
  const hers = things.filter(
    ({ person_id }) => !owner || !person_id || person_id === owner,
  );
  if (hers.length === 0) return "Nothing is on the packing list yet.";
  const still = hers.filter(({ packed }) => !packed);
  if (still.length === 0) return "Everything on the list is packed.";
  return `Still to pack: ${namesOf(still, MOST_NAMED)}.`;
}

function packed(things: string, facts: Facts): string {
  const inBag = ({ bag_id }: PackingItem) => {
    const bag = facts.bags.find(({ id }) => id === bag_id);
    return bag ? `, in ${bag.name}` : "";
  };
  return lines(
    named(things, facts).map(({ said, name }) => {
      const { items } = meantThings(said, facts);
      if (items.length === 0) return `${name} isn’t on the list.`;
      return lines(
        items
          .slice(0, MOST_PLANS)
          .map((item) =>
            item.packed
              ? `${item.name}: packed${inBag(item)}.`
              : `${item.name}: not packed yet${inBag(item)}.`,
          ),
      );
    }),
  );
}

/** A stay is left on its last day. It may be called "Check in at Pine Lodge". */
function checkOut(stay: Activity): string {
  const name = stay.title.replace(
    /^check(?:ing)?[- ]?in\b(?: (?:at|to|into))?\s*/i,
    "",
  );
  const day = formatShortDay(stay.end_day ?? stay.day);
  const at = stay.end_time ? `, ${formatTime(stay.end_time)}` : "";
  return `Check out${name && ` of ${name}`}: ${day}${at}.`;
}

function when(what: string, facts: Facts): string {
  const isOut = /^check(?:ing)?[- ]?out\b/i.test(what);
  return forEach(what, facts, (plan) =>
    isOut ? checkOut(plan) : `${plan.title}: ${whenIs(plan)}.`,
  );
}

const byClock = (a: Activity, b: Activity) =>
  `${a.day}${a.start_time ?? "99"}`.localeCompare(
    `${b.day}${b.start_time ?? "99"}`,
  );

/** What is still to come, soonest first. */
function ahead({ plans, now }: Facts): Activity[] {
  const isAhead = ({ day, start_time }: Activity) =>
    day > now.today ||
    (day === now.today &&
      start_time !== null &&
      toMinutes(start_time) >= now.minutes);
  return plans
    .filter((plan) => isOn(plan) && plan.status !== "done" && isAhead(plan))
    .sort(byClock);
}

function onDay(said: string, { plans, around }: Facts): string {
  const { day, part, outside } = readDay(plainTimes(said), around);
  if (outside) return `${outside} isn’t on this trip.`;
  if (!day) return "That day isn’t on this trip.";
  const wanted = part && partOf(looseTimeStart(part));
  const there = plans.filter(
    (plan) =>
      isOn(plan) &&
      plan.day === day &&
      (!wanted || partOf(placeInDay(NO_PLACE, plan)) === wanted),
  );
  const title = `${formatWeekday(day)}, ${formatMonthDay(day)}`;
  if (there.length === 0) {
    return `Nothing is planned for ${title}${part ? ` ${part}` : ""}.`;
  }
  return lines([
    title,
    ...there.map((plan) =>
      plan.start_time
        ? `${formatTime(plan.start_time)} ${plan.title}`
        : plan.title,
    ),
  ]);
}

function worn(what: string | undefined, facts: Facts): string {
  const { looks, around } = facts;
  const found = targetsFor(what ?? formatWeekday(around.near), looks, facts);
  if (typeof found === "string") return found;
  const dressed = found.flatMap((target) => {
    const { on } = wearingIn(target);
    return target.view && on.length > 0 ? [{ view: target.view, on }] : [];
  });
  if (dressed.length === 0) {
    return `No look for ${what?.replace(/^(?:my|our) /i, "the ") ?? "that day"} yet.`;
  }
  return lines(
    dressed.slice(0, MOST_PLANS).map(({ view, on }) => {
      const [plan] = view.plans;
      const to = plan?.title ?? view.name;
      const pieces = on.map((piece) =>
        typeof piece === "string" ? { name: piece } : piece,
      );
      return `${to ? `${to}: ` : ""}${namesOf(pieces, MOST_NAMED)}.`;
    }),
  );
}

const isStay = ({ category }: Activity) => category === "lodging";

function leaveFor(plan: Activity, timing: PlanTiming | undefined): string {
  if (!timing?.leaveBy) {
    // A drive starts when they leave. For the rest it is worked out.
    if (plan.category === "travel") return `${plan.title}: ${whenIs(plan)}.`;
    return `${plan.title} is ${whenIs(plan)}. How long it takes to get there isn’t known yet.`;
  }
  const ready = timing.getReadyBy
    ? ` Start getting ready at ${formatTime(timing.getReadyBy)}.`
    : "";
  return `Leave at ${formatTime(timing.leaveBy)} for ${plan.title}, ${formatShortDay(plan.day)}.${ready}`;
}

type Timings = Awaited<ReturnType<LeaveTimes>>;

/** The first time they set off that day, and the stays that end on it. */
function leaveOn(day: string, { plans }: Facts, timings: Timings): string {
  const there = plans
    .filter((plan) => isOn(plan) && plan.day === day && plan.start_time)
    .sort(byClock);
  const first =
    there.find(
      ({ id, category }) => timings.get(id)?.leaveBy || category === "travel",
    ) ?? there.find((plan) => !isStay(plan));
  const over = plans.filter(
    (plan) => isOn(plan) && isStay(plan) && plan.end_day === day,
  );
  return (
    lines([
      first ? leaveFor(first, timings.get(first.id)) : null,
      ...over.map(checkOut),
    ]) || `Nothing on ${formatWeekday(day)} says when to leave yet.`
  );
}

/** "Home" and "here" are left for whatever is next. */
const FROM_HERE = /^(?:(?:the|our|my) )?(?:home|house|here|room)$/i;

async function leave(
  { what, day: said, from }: Extract<Ask, { ask: "leave" }>,
  facts: Facts,
  times: LeaveTimes,
): Promise<string> {
  const { plans, around } = facts;
  const timings = await times();
  if (what) {
    return forEach(what, facts, (plan) => leaveFor(plan, timings.get(plan.id)));
  }
  if (said) {
    const { day, outside } = readDay(plainTimes(said), around);
    if (!day) return `${outside ?? "That day"} isn’t on this trip.`;
    return leaveOn(day, facts, timings);
  }

  const left =
    from && !FROM_HERE.test(from)
      ? plansMeant(from, plans.filter(isOn), around).slice(0, MOST_PLANS)
      : null;
  const lastDay = around.days.at(-1);
  // "When do we leave Vermont?" is about the way home.
  if (left?.length === 0 && lastDay) return leaveOn(lastDay, facts, timings);
  if (left?.length && !left.some(isStay)) {
    return lines(left.map((plan) => `${plan.title}: ${whenIs(plan)}.`));
  }
  const next = ahead(facts).find(({ id }) => timings.get(id)?.leaveBy);
  return (
    lines([
      next ? leaveFor(next, timings.get(next.id)) : null,
      ...(left ?? []).filter(isStay).map(checkOut),
    ]) || "There is nothing ahead to leave for yet."
  );
}

function booked({ title, status }: Activity): string {
  if (status === "booked" || status === "done") return `${title}: booked.`;
  return status === "idea"
    ? `${title}: not booked, it is only an idea so far.`
    : `${title}: not booked yet.`;
}

function where(what: string, facts: Facts): string {
  const isPlace = typeof plansIn(what, facts) !== "string";
  if (!isPlace && meantThings(what, facts).items.length > 0) {
    return packed(what, facts);
  }
  return forEach(what, facts, ({ title, location }) =>
    location ? `${title}: ${location}` : `${title}: no place yet.`,
  );
}

async function answer(
  ask: Ask,
  facts: Facts,
  times: LeaveTimes,
): Promise<string> {
  switch (ask.ask) {
    case "left":
      return left(facts);
    case "packed":
      return packed(ask.things, facts);
    case "when":
      return when(ask.what, facts);
    case "where":
      return where(ask.what, facts);
    case "booked":
      return forEach(ask.what, facts, booked);
    case "leave":
      return leave(ask, facts, times);
    case "worn":
      return worn(ask.what, facts);
    case "day":
      return onDay(ask.day, facts);
    case "next": {
      const [next] = ahead(facts);
      return next
        ? `${next.title}: ${whenIs(next)}.`
        : "Nothing more is planned.";
    }
  }
}

/** The same, with an answer to each question that the trip has one to. */
export async function withAnswers(
  told: Told,
  facts: Facts,
  times: LeaveTimes,
): Promise<Told> {
  const rest = told.rest.map(async (one) => {
    const ask = one.isQuestion && askOf(one.said);
    if (!ask) return one;
    return { ...one, why: await answer(ask, facts, times), isSo: true };
  });
  return { ...told, rest: await Promise.all(rest) };
}
