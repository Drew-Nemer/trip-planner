/**
 * Holds what she said against the trip: which dinner, whose boots, which day,
 * and whether it can be. Nothing is saved here. What may mean two things
 * comes back as a question, and what can't be done says why.
 */
import { toMinutes } from "@/features/itinerary/slots";
import { readTodo } from "@/features/todos/read-todo";
import type { Activity } from "@/lib/database.types";
import { plansCalled } from "./called";
import {
  capital,
  type Facts,
  type Of,
  row,
  type Way,
  type Worked,
  why,
} from "./facts";
import type { Meaning, Meant } from "./meant";
import type { Heard, Told, Unread } from "./steps";
import { book, change, drop, plan } from "./told-plans";
import { get, leave, pack, unpack } from "./told-things";

/** "We're here" long before a plan starts is not about that plan. */
const EARLY = 90;

const reach: Way<"reach"> = ({ step, what }, said, facts) => {
  const { plans, now } = facts;
  const going = plans.filter(({ status }) => !/idea|skipped/.test(status));
  const isStay = ({ category }: Activity) => category === "lodging";
  const named = what ? plansCalled(what, going, facts.around) : going;

  if (step !== "here") {
    const dayOf = (stay: Activity) =>
      step === "check-in" ? stay.day : (stay.end_day ?? stay.day);
    // A day early or late still means that one.
    const near = (stay: Activity) =>
      Math.abs(Date.parse(dayOf(stay)) - Date.parse(now.today));
    const [stay] = named
      .filter((one) => isStay(one) && near(one) <= 24 * 60 * 60 * 1000)
      .sort((a, b) => near(a) - near(b));
    return stay
      ? row(said, { do: "reach", plan: stay, step, day: dayOf(stay) })
      : why(
          step === "check-in"
            ? "There is no check-in on your plan today."
            : "There is no check-out on your plan today.",
        );
  }
  const [there] = named
    .filter(
      ({ day, start_time }) =>
        day === now.today &&
        start_time !== null &&
        toMinutes(start_time) <= now.minutes + EARLY,
    )
    .sort((a, b) => (b.start_time ?? "").localeCompare(a.start_time ?? ""));
  if (!there) return why("Nothing on your plan is due about now.");
  // At a hotel nothing but checking in is kept.
  return row(said, {
    do: "reach",
    plan: there,
    step: isStay(there) ? "check-in" : "here",
    day: there.day,
  });
};

const todo: Way<"todo"> = ({ line }, said, { now }) => {
  const { title, due } = readTodo(capital(line), now.today);
  return row(said, { do: "todo", title, due });
};

const WAYS: { [Do in Meaning["do"]]: Way<Do> } = {
  plan,
  change,
  book,
  drop,
  pack,
  unpack,
  leave,
  get,
  todo,
  reach,
};

/** What one meaning comes to. The table knows which way goes with which. */
const work = <Do extends Meaning["do"]>(
  meaning: Of<Do> & { do: Do },
  ...rest: [said: string, facts: Facts, before: Heard[]]
): Worked => WAYS[meaning.do](meaning, ...rest);

/** Everything she said, held against the trip, in the order she said it. */
export function workOut(told: Meant[], facts: Facts): Told {
  const heard: Heard[] = [];
  const rest: Unread[] = [];
  let before: Heard[] = [];
  for (const { said, may, isQuestion } of told) {
    if (isQuestion) {
      rest.push({ said, why: "That is a question, so nothing is saved." });
      before = [];
      continue;
    }
    const worked = may.map((meaning) => work(meaning, said, facts, before));
    const done = worked.flatMap((one) => ("rows" in one ? one : []));
    if (done.length === 0) {
      const [no] = worked.flatMap((one) => ("why" in one ? one : []));
      rest.push({ said, why: no?.why || null, isSo: no?.isSo });
      before = [];
      continue;
    }
    // "Cancel the spa" may be a call to make, or off the plan: one question.
    const [{ rows, isInstead }] = done;
    const both = done.flatMap((one) => one.rows.flatMap((row) => row.may));
    before = done.length > 1 ? [{ said, may: both }] : rows;
    if (isInstead) heard.pop();
    heard.push(...before);
  }
  return { heard, rest };
}
