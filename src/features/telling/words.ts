/** What the list says about each thing that was told. */
import type { Draft } from "@/features/add-plan/draft";
import { addedWords, whenWords } from "@/features/add-plan/words";
import { partOfDay } from "@/features/itinerary/loose-time";
import { DAY_MINUTES, toClock } from "@/features/itinerary/slots";
import { partOf } from "@/features/outfits/place";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { Activity, Person } from "@/lib/database.types";
import { formatShortDay, formatTime, formatWeekday } from "@/lib/dates";
import type { Reached } from "./meant";
import {
  type Dressing,
  isSameLook,
  type LookFor,
  type PlanToAdd,
  type Step,
} from "./steps";

export type Said = {
  title: string;
  /** Under it: when, where, whose. */
  detail: string;
  /** How it was, for something that changes. */
  was?: string;
  /** What else comes of it. */
  note?: string;
  /** What has to be looked at before it can be saved. */
  problem?: string;
};

type People = Pick<Person, "id" | "name">[];
type When = Pick<Activity, "day" | "start_time" | "place_at">;

const list = new Intl.ListFormat("en", { type: "conjunction" });
const joined = (parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(", ");

/** "Sat, Mar 6, 10:00 AM", or with the part of the day it is in. */
const timeOf = (plan: When) =>
  joined([
    formatShortDay(plan.day),
    plan.start_time
      ? formatTime(plan.start_time)
      : partOfDay(plan)?.toLowerCase(),
  ]);

/** "Boots, Hat and 3 more". */
export function namesOf(items: { name: string }[], most = 3): string {
  const names = items.map(({ name }) => name);
  if (names.length <= most) return list.format(names);
  return list.format([
    ...names.slice(0, most - 1),
    `${names.length - most + 1} more`,
  ]);
}

/** A whole outfit is read at a glance, not counted. */
const MOST_WORN = 6;

const REACHED: Record<Reached, string> = {
  "check-in": "Checked in",
  "check-out": "Checked out",
  here: "You’re there",
};

/** Which of them it is, where there is more than one. */
function nameIn(who: string | null, people: People): string | undefined {
  if (people.length < 2) return undefined;
  return people.find(({ id }) => id === who)?.name.split(" ")[0];
}

function whoseWords(who: string | null, people: People): string | null {
  if (people.length < 2) return null;
  if (who === EACH_PERSON) return "one each";
  const name = nameIn(who, people);
  return name ? `for ${name}` : "shared";
}

/** "Dinner, Fri, Mar 5", or "Fri, Mar 5, evening" where there is no plan. */
function targetOf(to: LookFor): string {
  if ("plan" in to) return joined([to.plan.title, formatShortDay(to.plan.day)]);
  if ("told" in to) {
    const { title, day } = to.told.draft;
    return joined([title, day && formatShortDay(day)]);
  }
  // A day alone begins in the morning, which nobody said.
  const part = partOf(to.place);
  return joined([formatShortDay(to.day), part !== "morning" && part]);
}

const goingOn = ({ on, made }: Dressing) => [
  ...on,
  ...made.map((name) => ({ name })),
];

/** When it is over, in minutes, if she said so and it isn't only usual. */
export const endSaid = ({
  when,
  length,
  isLengthSaid,
}: Pick<Draft, "when" | "length" | "isLengthSaid">): number | null =>
  isLengthSaid && length && when && "at" in when ? when.at + length : null;

const GETS_NOTE = "Gets a note";

/** What one step does, in words. */
export function wordsFor(step: Step, people: People): Said {
  switch (step.do) {
    case "plan": {
      const { title, day, when, until, out, status, place, goesTo } =
        step.draft;
      const ends = endSaid(step.draft);
      return {
        title,
        detail: joined([
          day ? formatShortDay(day) : "No day yet",
          [
            when && whenWords(when),
            ends !== null && `to ${formatTime(toClock(ends % DAY_MINUTES))}`,
            until && `to ${formatShortDay(until)}`,
            out !== null && formatTime(toClock(out)),
          ]
            .filter(Boolean)
            .join(" "),
          place && !title.includes(place.says.split(",")[0])
            ? place.says.split(",")[0]
            : goesTo === "home" && "at home",
          status === "booked" ? "booked" : status === "idea" && day && "maybe",
        ]),
        note: step.draft.note ?? undefined,
        problem: step.outside
          ? `${step.outside} isn’t on this trip. Pick a day.`
          : undefined,
      };
    }
    case "change": {
      const { was, now } = step;
      const before = timeOf(was);
      const after = timeOf(now);
      const isRenamed = was.title !== now.title;
      const isBooked = was.status !== "booked" && now.status === "booked";
      // Only what comes to the notes. What was there she knows.
      const note =
        step.change.notes?.slice(was.notes?.length ?? 0).trim() || undefined;
      if (step.change.end_time && now.category === "lodging") {
        const leaves = formatShortDay(now.end_day ?? now.day);
        return {
          title: now.title,
          detail: `Check out ${leaves}, ${formatTime(step.change.end_time)}`,
          note,
        };
      }
      if (note && before === after && !isRenamed && !isBooked) {
        return { title: now.title, detail: GETS_NOTE, note };
      }
      return {
        title: now.title,
        was: joined([isRenamed && was.title, before !== after && before]),
        detail: joined([
          (before !== after || !isBooked) && after,
          isBooked && "booked",
        ]),
        note,
        // Whoever took the booking doesn't know.
        problem:
          was.status === "booked" && (before !== after || isRenamed)
            ? "Only here. The booking itself isn’t changed."
            : undefined,
      };
    }
    case "drop":
      return {
        title: step.plan.title,
        detail: `${timeOf(step.plan)}, comes off your plan`,
        problem:
          step.plan.status === "booked"
            ? "Only here. The booking itself isn’t cancelled."
            : undefined,
      };
    case "pack": {
      const { name, quantity, who, bag, noBag, isPacked, isGot } = step;
      return {
        title: quantity > 1 ? `${quantity} ${name}` : name,
        detail: joined([
          isGot ? "To take home" : isPacked ? "Packed" : "To pack",
          whoseWords(who, people),
          bag && `in ${bag.name}`,
          !bag && noBag && `no ${noBag} among the bags yet`,
        ]),
      };
    }
    case "tick":
      return {
        title: namesOf(step.items),
        detail: joined([
          step.isPacked ? "Packed" : "Not packed",
          step.bag && `in ${step.bag.name}`,
          step.without && `without ${namesOf(step.without)}`,
        ]),
      };
    case "place":
      return {
        title: namesOf(step.items),
        detail: joined([
          `Goes in ${step.bag.name}`,
          step.without && `without ${namesOf(step.without)}`,
        ]),
      };
    case "amount": {
      const { item, quantity } = step;
      return {
        title: `${quantity} ${item.name}`,
        was: `${item.quantity} ${item.name}`,
        detail: "On your packing list",
      };
    }
    case "leave":
      return { title: namesOf(step.items), detail: "Stays at home" };
    case "wear": {
      const { look, off, made } = step;
      const on = goingOn(step);
      const to = step.for ? targetOf(step.for) : look?.name;
      const whose = nameIn(step.who, people);
      const its = `${whose ? `${whose}’s` : "the"} outfit for ${to}`;
      return {
        title: namesOf(on.length > 0 ? on : off, MOST_WORN),
        was: on.length > 0 ? namesOf(off, MOST_WORN) : "",
        detail: look
          ? `${on.length > 0 ? "On" : "Off"} ${its}`
          : `${whose ? `${whose}’s new` : "New"} outfit for ${to}`,
        ...(made.length > 0 && {
          note: `New on the packing list: ${list.format(made)}`,
        }),
      };
    }
    case "restyle":
      return {
        title: step.name,
        was: step.item.name === step.name ? "" : step.item.name,
        detail: "Looks like this from now on",
      };
    case "todo":
      return {
        title: step.title,
        detail: joined(["To do", step.due && `by ${formatShortDay(step.due)}`]),
      };
    case "reach":
      return { title: step.plan.title, detail: REACHED[step.step] };
  }
}

/** What tells this look from the others it may be. */
function answerForLook(step: Dressing, among: Step[]): string {
  const others = among.filter((one) => one.do === "wear");
  const isEverywhere = (name: string) =>
    others.every((one) => goingOn(one).some((piece) => piece.name === name));
  const pieces = [
    ...step.on.map(({ name }) => ({ name, says: name })),
    ...step.made.map((name) => ({ name, says: `New: ${name}` })),
  ].filter(({ name }) => !isEverywhere(name));
  const to = (one: Dressing) => (one.for ? targetOf(one.for) : one.look?.name);
  const isElsewhere = others.some((one) => to(one) !== to(step));
  // The one she has for it, or a second beside it.
  const isEither = others.some(
    (one) => !one.look !== !step.look && to(one) === to(step),
  );
  if (isEither) {
    const what = step.look
      ? "Change the outfit you have"
      : "Make another outfit";
    // "The boots" may be two pairs as well: then each answer says which.
    const alike = others.filter(
      (one) => one.look?.id === step.look?.id && to(one) === to(step),
    );
    const isOff = (one: Dressing, name: string) =>
      one.off.some((piece) => piece.name === name);
    const kept = alike
      .flatMap(({ off }) => off.map(({ name }) => name))
      .filter((name, at, all) => all.indexOf(name) === at)
      .filter((name) => step.look && !isOff(step, name));
    const added = pieces.map(({ name, says }) =>
      says === name ? name : `new ${name}`,
    );
    const names = alike.length > 1 ? [...kept, ...added] : [];
    const which = names.length > 0 && `with ${list.format(names)}`;
    return joined([isElsewhere ? `${what} for ${to(step)}` : what, which]);
  }
  const words = [
    list.format(pieces.map(({ says }) => says)),
    isElsewhere && to(step),
  ].filter(Boolean);
  return words.join(", for ") || namesOf(goingOn(step)) || takesOff(step);
}
/** Where nothing goes on, an answer would have no words at all. */
const takesOff = ({ off, look }: Dressing) =>
  [`Take off ${namesOf(off)}`, look?.name].filter(Boolean).join(", ");

/** Only what tells a new plan from the others: "Saturday", or its name. */
function answerForPlan({ draft }: PlanToAdd, among: Step[]): string {
  const drafts = among.flatMap((one) => (one.do === "plan" ? one.draft : []));
  const isTold = (of: (one: Draft) => unknown) =>
    new Set(drafts.map((one) => JSON.stringify(of(one)))).size > 1;
  const { title, day, when } = draft;
  const words = [
    isTold((one) => one.title) && title,
    isTold((one) => one.day) && (day ? formatWeekday(day) : "No day yet"),
    isTold((one) => one.when) && whenWords(when),
  ].filter(Boolean);
  return words.join(", ") || title;
}

/** Whether it is asked what a thing is: a plan, to pack, or to take home. */
export const isUnclear = (among: Step[]) =>
  among.length > 1 &&
  among.some((one) => one.do === "pack") &&
  among.every(({ do: is }) => is === "pack" || is === "plan" || is === "todo");

/** What an answer to "this or that?" is called on its button. */
export function answerFor(step: Step, among: Step[]): string {
  const isMixed = new Set(among.map((one) => one.do)).size > 1;
  switch (step.do) {
    case "plan":
      if (among.filter((one) => one.do === "plan").length > 1) {
        return answerForPlan(step, among);
      }
      return isUnclear(among) ? "A plan" : "Add another";
    case "change":
      return isMixed
        ? `Change ${step.was.title}`
        : `${step.was.title}, ${timeOf(step.was)}`;
    case "drop":
      return isMixed
        ? "Take it off the plan"
        : `${step.plan.title}, ${timeOf(step.plan)}`;
    case "todo":
      return isUnclear(among) ? "To do on the trip" : "Remind me to";
    case "pack":
      if (isUnclear(among)) return step.isGot ? "To take home" : "To pack";
      return `New: ${step.name}`;
    case "tick":
    case "leave":
    case "place":
      if (step.items.length === 1) return step.items[0].name;
      return step.items.length === 2 ? "Both" : `All ${step.items.length}`;
    case "wear":
      return isMixed
        ? goingOn(step).length > 0
          ? `Wear ${namesOf(goingOn(step))} instead`
          : takesOff(step)
        : answerForLook(step, among);
    case "amount":
      return `${step.quantity} ${step.item.name}`;
    case "restyle":
      return isMixed ? `Change it to ${step.name}` : step.item.name;
    case "reach":
      return step.plan.title;
  }
}

const COUNTED: Record<Step["do"], [one: string, more: string]> = {
  plan: ["1 plan added", "# plans added"],
  change: ["1 plan changed", "# plans changed"],
  drop: ["1 plan taken off", "# plans taken off"],
  pack: ["1 thing listed", "# things listed"],
  tick: ["1 thing ticked", "# things ticked"],
  place: ["1 thing moved", "# things moved"],
  amount: ["1 amount changed", "# amounts changed"],
  leave: ["1 thing left at home", "# things left at home"],
  wear: ["1 outfit dressed", "# outfits dressed"],
  restyle: ["1 piece changed", "# pieces changed"],
  todo: ["1 to-do added", "# to-dos added"],
  reach: ["checked off", "checked off"],
};

function savedOne(step: Step, people: People): string {
  const { title, detail } = wordsFor(step, people);
  if (step.do === "plan") return addedWords(step.draft);
  if (step.do === "change") {
    return detail === GETS_NOTE
      ? `${title}: note added`
      : `${title}: now ${detail}`;
  }
  if (step.do === "drop") return `${title} is off your plan`;
  // A name keeps its capital: "Ann’s new look".
  const says = /^\S+’s\b/.test(detail)
    ? detail
    : `${detail[0].toLowerCase()}${detail.slice(1)}`;
  return `${title}: ${says}`;
}

/** What was saved, for the line that offers Undo. */
export function savedWords(steps: Step[], people: People): string {
  if (steps.length === 1) return savedOne(steps[0], people);
  const counts = new Map<Step["do"], number>();
  for (const [at, step] of steps.entries()) {
    const isCounted =
      step.do === "wear" &&
      steps
        .slice(0, at)
        .some((one) => one.do === "wear" && isSameLook(one, step));
    if (isCounted) continue;
    const more = "items" in step ? step.items.length : 1;
    counts.set(step.do, (counts.get(step.do) ?? 0) + more);
  }
  if (counts.size > 3) return `${steps.length} things saved`;
  const parts = [...counts].map(([what, count]) =>
    COUNTED[what][count === 1 ? 0 : 1].replace("#", String(count)),
  );
  const words = list.format(parts);
  return words[0].toUpperCase() + words.slice(1);
}
