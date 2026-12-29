/** What the list says about each thing that was told. */
import { addedWords, whenWords } from "@/features/add-plan/words";
import { partOfDay } from "@/features/itinerary/loose-time";
import { EACH_PERSON } from "@/features/spaces/by-person";
import type { Activity, Person } from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";
import type { Reached } from "./meant";
import type { Step } from "./steps";

export type Said = {
  title: string;
  /** Under it: when, where, whose. */
  detail: string;
  /** How it was, for something that changes. */
  was?: string;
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

const REACHED: Record<Reached, string> = {
  "check-in": "Checked in",
  "check-out": "Checked out",
  here: "You’re there",
};

function whoseWords(who: string | null, people: People): string | null {
  if (people.length < 2) return null;
  if (who === EACH_PERSON) return "one each";
  const person = people.find(({ id }) => id === who);
  return person ? `for ${person.name.split(" ")[0]}` : "shared";
}

/** What one step does, in words. */
export function wordsFor(step: Step, people: People): Said {
  switch (step.do) {
    case "plan": {
      const { title, day, when, until, status, place, goesTo } = step.draft;
      return {
        title,
        detail: joined([
          day ? formatShortDay(day) : "No day yet",
          until ? `to ${formatShortDay(until)}` : when && whenWords(when),
          place && !title.includes(place.says.split(",")[0])
            ? place.says.split(",")[0]
            : goesTo === "home" && "at home",
          status === "booked" ? "booked" : status === "idea" && day && "maybe",
        ]),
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
      return {
        title: now.title,
        was: joined([isRenamed && was.title, before !== after && before]),
        detail: joined([
          (before !== after || !isBooked) && after,
          isBooked && "booked",
        ]),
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
      const { name, quantity, who, bag, isPacked, isGot } = step;
      return {
        title: quantity > 1 ? `${quantity} ${name}` : name,
        detail: joined([
          isGot ? "To take home" : isPacked ? "Packed" : "To pack",
          whoseWords(who, people),
          bag && `in ${bag.name}`,
        ]),
      };
    }
    case "tick":
      return {
        title: namesOf(step.items),
        detail: joined([
          step.isPacked ? "Packed" : "Not packed",
          step.bag && `in ${step.bag.name}`,
        ]),
      };
    case "place":
      return { title: namesOf(step.items), detail: `Goes in ${step.bag.name}` };
    case "leave":
      return { title: namesOf(step.items), detail: "Stays at home" };
    case "todo":
      return {
        title: step.title,
        detail: joined(["To do", step.due && `by ${formatShortDay(step.due)}`]),
      };
    case "reach":
      return { title: step.plan.title, detail: REACHED[step.step] };
  }
}

/** What an answer to "this or that?" is called on its button. */
export function answerFor(step: Step, among: Step[]): string {
  const isMixed = new Set(among.map((one) => one.do)).size > 1;
  switch (step.do) {
    case "plan":
      return "Add another";
    case "change":
      return isMixed
        ? `Change ${step.was.title}`
        : `${step.was.title}, ${timeOf(step.was)}`;
    case "drop":
      return isMixed
        ? "Take it off the plan"
        : `${step.plan.title}, ${timeOf(step.plan)}`;
    case "todo":
      return "Remind me to";
    case "pack":
      return `New: ${step.name}`;
    case "tick":
    case "leave":
    case "place":
      if (step.items.length === 1) return step.items[0].name;
      return step.items.length === 2 ? "Both" : `All ${step.items.length}`;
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
  leave: ["1 thing left at home", "# things left at home"],
  todo: ["1 to-do added", "# to-dos added"],
  reach: ["checked off", "checked off"],
};

function savedOne(step: Step, people: People): string {
  const { title, detail } = wordsFor(step, people);
  if (step.do === "plan") return addedWords(step.draft);
  if (step.do === "change") return `${title}: now ${detail}`;
  if (step.do === "drop") return `${title} is off your plan`;
  return `${title}: ${detail[0].toLowerCase()}${detail.slice(1)}`;
}

/** What was saved, for the line that offers Undo. */
export function savedWords(steps: Step[], people: People): string {
  if (steps.length === 1) return savedOne(steps[0], people);
  const counts = new Map<Step["do"], number>();
  for (const step of steps) {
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
