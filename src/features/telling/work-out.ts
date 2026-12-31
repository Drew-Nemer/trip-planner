/**
 * Holds what she said against the trip: which dinner, whose boots, which day,
 * and whether it can be. Nothing is saved here. What may mean two things
 * comes back as a question, and what can't be done says why.
 */
import { toMinutes } from "@/features/itinerary/slots";
import { nameKey } from "@/features/packing/words";
import { readTodo } from "@/features/todos/read-todo";
import type { Activity } from "@/lib/database.types";
import { allOfIt, isAllOfIt, isLeftOut, thingsNamedIn } from "./all-of-it";
import { plansCalled } from "./called";
import {
  type Beside,
  capital,
  type Facts,
  type Of,
  row,
  type Way,
  type Worked,
  why,
} from "./facts";
import type { Meaning, Meant } from "./meant";
import { asOfOne } from "./of-one";
import type { Heard, Step, Told, Unread } from "./steps";
import { byWearer, wear } from "./told-looks";
import { restyle } from "./told-pieces";
import { book, change, drop, plan } from "./told-plans";
import { AS_IT_IS, asItIs, get, leave, pack, unpack } from "./told-things";

/** "We're here" long before a plan starts is not about that plan. */
const EARLY = 90;

const reach: Way<"reach"> = ({ step, what }, said, facts, before) => {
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
    // "Check into Pine Lodge", weeks before the trip, is where they will stay.
    if (!stay && !facts.isUnderWay && step === "check-in" && what) {
      const line = /^check/i.test(what) ? what : `Check in at ${what}`;
      return plan({ do: "plan", line, isStay: true }, said, facts, before);
    }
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
  wear,
  restyle,
  todo,
  reach,
};

/** What one meaning comes to. The table knows which way goes with which. */
const work = <Do extends Meaning["do"]>(
  meaning: Of<Do> & { do: Do },
  ...rest: [said: string, facts: Facts, before: Heard[]]
): Worked => WAYS[meaning.do](meaning, ...rest);

type SoFar = NonNullable<Facts["soFar"]>;

/** The plan something is worn to, where there is only one it can be. */
function wornTo({ may }: Heard): SoFar["plan"] {
  const plans = may.map((step) =>
    step.do === "wear" && step.for && "plan" in step.for ? step.for.plan : null,
  );
  const [plan] = plans;
  return plans.every((one) => one === plan) ? plan : null;
}

/** The plan that a row is about, if it is about one. */
function planIn(row: Heard | undefined): SoFar["plan"] {
  const step = row?.may[0];
  switch (step?.do) {
    case "plan":
      return step;
    case "change":
      return step.now;
    case "reach":
      return step.plan;
    case "wear":
      return row ? wornTo(row) : null;
    default:
      return null;
  }
}

/** What a step would save, to tell two that come to the same. */
function resultOf(step: Step): string | null {
  switch (step.do) {
    case "plan": {
      const { title, day, when, until, out, status } = step.draft;
      return JSON.stringify([title, day, when, until, out, status]);
    }
    case "change":
      return JSON.stringify([step.was.id, step.change]);
    case "drop":
      return step.plan.id;
    default:
      return null;
  }
}

/** Nobody can choose between two answers that are the same one. */
const distinct = (may: Step[]) =>
  may.filter((step, at) => {
    const result = resultOf(step);
    return (
      result === null ||
      may.findIndex((one) => one.do === step.do && resultOf(one) === result) ===
        at
    );
  });

const JOINS = /^(?:add|invite) (.+?) (?:to|for) (.+)$/i;

/** "Add Sam to dinner" is no plan of that name, but a tap on the dinner. */
function whoJoins(said: string, { people, plans, around }: Facts) {
  const [, who, what] = said.match(JOINS) ?? [];
  if (!who) return null;
  const isPerson = who
    .split(/,| and /)
    .map((one) => one.trim())
    .every(
      (one) =>
        /^\p{Lu}\p{L}+$/u.test(one) ||
        people.some(({ name }) => nameKey(name).startsWith(nameKey(one))),
    );
  const [plan] = isPerson ? plansCalled(what, plans, around) : [];
  return plan
    ? `Who is going is picked on the plan itself: open “${plan.title}” and tap “Who’s going”.`
    : null;
}

/** "Pack a wig and boots, no wait, not the wig": the rows without it. */
function withoutThese(things: string, heard: Heard[]): Heard[] | null {
  const keys = things
    .split(/\s*,\s*|\s+(?:and|or|nor)\s+/i)
    .map((one) => nameKey(one.replace(/^(?:the|my|our|an?)\s+/i, "")));
  const isOne = (key: string, { may: [step] }: Heard) =>
    step?.do === "plan"
      ? nameKey(step.draft.title) === key
      : step?.do === "pack" &&
        !step.isPacked &&
        ` ${nameKey(step.name)}`.endsWith(` ${key}`);
  return keys.every((key) => heard.some((row) => isOne(key, row)))
    ? heard.filter((row) => !keys.some((key) => isOne(key, row)))
    : null;
}

/** What is to be bought or done with a thing first: it isn't packed yet. */
const DOES_FIRST =
  /^(?:buy|get|grab|find|pack|add|bring|wash|dry|charge|iron|clean)\b/i;
/** What one part says of things, for "everything" in another part. */
function besideAll({ said, may, isQuestion }: Meant, facts: Facts): Beside[] {
  if (isQuestion) return [];
  if (may.length === 0) return [{ words: said, isRead: false }];
  return may.flatMap((one): Beside[] => {
    switch (one.do) {
      case "pack":
      case "unpack":
      case "leave":
      case "get":
        return allOfIt(one.things, one.do === "pack" ? one.bag : undefined)
          ? []
          : [{ words: `${one.things}, ${said}`, isRead: true }];
      case "todo":
        return [{ words: `${one.line}, ${said}`, isRead: true }];
      case "drop":
        return [{ words: one.what, isRead: true }];
      case "wear":
        return [{ words: `${one.things ?? ""}`, isRead: true }];
      case "plan":
        return DOES_FIRST.test(one.line) || isLeftOut(said, facts)
          ? [{ words: one.line, isRead: true }]
          : [];
      default:
        return [];
    }
  });
}
/** "It" may be the last thing told, or else the plan she picked. */
const hasIt = (before: Heard[]) =>
  /^(?:plan|change)$/.test(before.at(-1)?.may[0]?.do ?? "");

/** "It's at 3", of a plan that is at three. */
const isAsItWas = ({ may: [step] }: Heard) =>
  step?.do === "change" &&
  JSON.stringify(step.was) === JSON.stringify(step.now);

/**
 * What is left out of "everything" may have a row of its own as well. Then that
 * one stands, and nothing says of the others that they stay as they are.
 */
function onceOut(heard: Heard[], rest: Unread[], facts: Facts): Told {
  const isAuto = (step: Step) => step.do === "tick" && step.isLeftOut === true;
  const own = new Set(
    heard
      .flatMap(({ may }) => may)
      .filter((step) => !isAuto(step))
      .flatMap((step) =>
        step.do === "place" ||
        step.do === "leave" ||
        (step.do === "tick" && !step.isPacked)
          ? step.items
          : [],
      ),
  );
  const out = heard.flatMap(({ may: [step] }) =>
    step.do === "tick" && step.isLeftOut ? step.items : [],
  );
  if (out.length === 0) return { heard, rest };
  return {
    heard: heard.flatMap((row): Heard[] => {
      const [step] = row.may;
      if (step.do !== "tick" || !step.isLeftOut) return [row];
      const items = step.items.filter((item) => !own.has(item));
      return items.length > 0 ? [{ ...row, may: [{ ...step, items }] }] : [];
    }),
    rest: rest.filter(
      ({ said, why }) =>
        why !== AS_IT_IS ||
        !thingsNamedIn(said, facts.things).some((item) => out.includes(item)),
    ),
  };
}

/** Everything she said, held against the trip, in the order she said it. */
export function workOut(told: Meant[], facts: Facts): Told {
  const { about } = facts;
  const heard: Heard[] = [];
  const rest: Unread[] = [];
  let before: Heard[] = [];
  /** What was said of the picked plan so far, or that plan as it is. */
  const ofAbout = (said: string): Heard[] => {
    if (!about) return [];
    const row = heard.find(({ may: [step] }) =>
      step?.do === "change" ? step.was.id === about.id : false,
    );
    const as: Step = { do: "change", was: about, now: about, change: {} };
    return [row ?? { said, may: [as] }];
  };
  let plan: SoFar["plan"] = null;
  const all = told.flatMap((one) => byWearer(one, facts));
  const hasAll = all.some(isAllOfIt);
  for (const [at, { said, may, isQuestion }] of all.entries()) {
    if (isQuestion) {
      rest.push({
        said,
        why: "Your trip has no answer to that. You can ask about plans, packing, outfits and when to leave.",
        isQuestion,
      });
      before = [];
      continue;
    }
    const joined = whoJoins(said, facts);
    if (joined) {
      rest.push({ said, why: joined });
      before = [];
      continue;
    }
    const [first] = may;
    const gone =
      first?.do === "leave" ? first.things : first?.do === "drop" && first.what;
    const stays = gone && withoutThese(gone, heard);
    if (stays) {
      heard.splice(0, heard.length, ...stays);
      before = [];
      continue;
    }
    const told = heard.flatMap(({ may: [step] }) =>
      step.do === "plan" ? [step] : [],
    );
    const known: Facts = {
      ...facts,
      soFar: {
        told,
        plan,
        beside: all.toSpliced(at, 1).flatMap((one) => besideAll(one, facts)),
        hasAll,
      },
    };
    let was = about && !hasIt(before) ? ofAbout(said) : before;
    const worked: Worked[] = may.map((meaning) => {
      const ofIt = asOfOne(meaning, facts);
      if (ofIt) was = ofAbout(said);
      return work(ofIt ?? meaning, said, known, was);
    });
    // "Only the scarf is still wet", beside "everything": it stays as it is.
    if (may.length === 0 && hasAll && isLeftOut(said, facts)) {
      worked.push(asItIs);
    }
    const done = worked.flatMap((one) => ("rows" in one ? one : []));
    if (done.length === 0) {
      const [no] = worked.flatMap((one) => ("why" in one ? one : []));
      rest.push({
        said,
        why: no?.why || null,
        isSo: no?.isSo,
        ...(no?.locked && { locked: no.locked }),
      });
      before = [];
      plan = no?.about ?? plan;
      continue;
    }
    // "Cancel the spa" may be a call to make, or off the plan: one question.
    const [{ rows, isInstead, insteadOf }] = done;
    if (insteadOf) {
      const at = heard.findIndex(({ may }) => may[0] === insteadOf);
      before = rows;
      heard.splice(at, 1, ...rows);
      plan = planIn(rows.at(-1)) ?? plan;
      continue;
    }
    const both = distinct(
      done.flatMap((one) => one.rows.flatMap((row) => row.may)),
    );
    before = done.length > 1 ? [{ said, may: both }] : rows;
    const instead = isInstead ? heard.lastIndexOf(was[was.length - 1]) : -1;
    if (instead >= 0) heard.splice(instead, 1);
    if (about && before.every(isAsItWas)) {
      rest.push({ said, why: "It says so already.", isSo: true });
      before = [];
      continue;
    }
    heard.splice(instead >= 0 ? instead : heard.length, 0, ...before);
    plan = planIn(before.at(-1)) ?? plan;
  }
  return onceOut(heard, rest, facts);
}
