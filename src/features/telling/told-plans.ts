/** What she says of plans: new ones, changed ones, booked ones, dropped ones. */

import { maybeNextDay, standsAt } from "@/features/add-plan/ask-first";
import { clockOf } from "@/features/add-plan/booking";
import { type Around, readDay } from "@/features/add-plan/day-in-line";
import { type Draft, type Picks, readDraft } from "@/features/add-plan/draft";
import { inTrip } from "@/features/add-plan/in-trip";
import { notesOf } from "@/features/add-plan/shorten";
import { placeInName, stayNamed } from "@/features/add-plan/where";
import {
  type PlanChange,
  type PlanFields,
  settle,
} from "@/features/itinerary/change-plan";
import { looseTimeStart } from "@/features/itinerary/loose-time";
import {
  guessActivityCategory,
  parseQuickActivity,
} from "@/features/itinerary/quick-add";
import { toMinutes } from "@/features/itinerary/slots";
import { partOf } from "@/features/outfits/place";
import { nameKey } from "@/features/packing/words";
import { knownPlaces } from "@/features/places/known";
import type { Activity } from "@/lib/database.types";
import { bagCalled, plansCalled, plansMeant, wordsOf } from "./called";
import {
  capital,
  type Facts,
  IT,
  MOST,
  type Of,
  row,
  soAlready,
  type Way,
  type Worked,
  why,
} from "./facts";
import { newTime } from "./new-time";
import { plainTimes } from "./spoken";
import type { Heard, PlanToAdd, Step } from "./steps";
import { changeLook } from "./told-pieces";
import { leave, meantThings } from "./told-things";

const RESERVED =
  /\s*\b(?:reservations?|booked|reserved|tickets?(?= (?:for|to)\b))\b(?: (?:for|to)\b)?/gi;
const MEAL = /\b(breakfast|brunch|lunch|dinner|supper)\b/i;
/** "Dinner" in "Birthday dinner at Joe's", and none in "nap before dinner". */
const IS_MEAL =
  /^(?:(?!(?:for|to|before|after|until|till|from|and)\b)\S+ )*?(breakfast|brunch|lunch|dinner|supper)\b/i;
/** What was said of a plan that is there, and no name for it. */
const NO_NAME =
  /^(?:can|could|shall|should|may|might|would|will|i|we|it|is|are|let's|maybe|please|what|how)\b|\b(?:move|moved|moving|push|pushed|pushing|change|changed|changing|switch|shift|bump|reschedule|rescheduled)\b|\b(?:to|at|on|for|from|by|be|is|are)$/i;

const noPlan = (what: string) =>
  why(
    `Nothing on your plan is called “${what.replace(/^(?:the|my|our)\s+/i, "")}”.`,
  );

/**
 * Where a plan is, when it names a place the trip knows already. Any other
 * place is only a guess, which the list offers and never fills in.
 */
function placeOf(draft: Draft, { plans, home }: Facts): Picks["place"] {
  if (draft.place || draft.goesTo || !draft.day) return null;
  const places = knownPlaces(plans, draft.day, home);
  const stay = stayNamed(draft, places);
  if (stay) return { choice: stay.choice, says: stay.name };
  const used = places.filter(({ kind }) => kind === "used");
  const name = placeInName(draft);
  const found =
    name && used.find((place) => nameKey(place.name) === nameKey(name));
  return found
    ? { choice: found.choice, says: found.choice.location ?? found.name }
    : null;
}

/** "Museum on Wednesday" without the day, which is not on the trip. */
const withoutDay = (line: string, day: string) =>
  line.replace(
    new RegExp(`(?:\\s*\\b(?:on|this|next|for))?\\s*\\b${day}\\b`, "i"),
    "",
  );

/** The plan a line makes, as the add panel would read it. */
function planStep(
  { line, near, note, isBooked, isStay }: Of<"plan">,
  facts: Facts,
): PlanToAdd {
  const around = { ...facts.around, near: near ?? facts.around.near };
  const { outside } = readDay(line, around);
  const said = outside ? withoutDay(line, outside) : line;
  const alone = (isBooked ? said.replace(RESERVED, "") : said).trim() || line;
  const told = (facts.soFar?.told ?? []).map(({ draft }) => ({
    day: draft.day ?? "",
    title: draft.title,
    notes: draft.note,
    category: draft.category,
  }));
  const plans = [...facts.plans, ...told];
  const text = capital(
    inTrip(alone, readDraft(alone, {}, around), plans, around.days),
  );
  const picks: Picks = {
    ...(isBooked && { status: "booked" }),
    ...(isStay && { kind: "stay" }),
  };
  const place = placeOf(readDraft(text, picks, around), facts);
  if (place) picks.place = place;
  const step = { line: text, near: around.near, picks, note };
  return {
    do: "plan",
    ...step,
    draft: draftOf(step, facts.around),
    outside,
  };
}

/** How a plan that was told reads, with what was picked for it since. */
export const draftOf = (
  {
    line,
    picks,
    near,
    note = "",
  }: Pick<PlanToAdd, "line" | "picks" | "near" | "note">,
  around: Around,
): Draft => {
  const draft = readDraft(line, picks, { ...around, near });
  return { ...draft, note: notesOf([draft.note ?? "", note]) };
};

/** What a draft says of when it is, as a change to a plan there already. */
function whenOf(draft: Draft, was: Activity): PlanChange {
  const { when } = draft;
  if (when && "part" in when) {
    // "Then dinner" says nothing new of a dinner at 7.
    const at = was.start_time && partOf(toMinutes(was.start_time));
    if (at === partOf(looseTimeStart(when.part))) return {};
    return { start_time: null, place_at: looseTimeStart(when.part) };
  }
  const { start_time, end_time } = clockOf(draft);
  return start_time ? { start_time, ...(end_time && { end_time }) } : {};
}

/** A plan with a change made to it, or why it can't be made. */
function changeStep(
  was: Activity,
  change: PlanChange | string,
  { trip }: Facts,
): Step | string {
  if (typeof change === "string") return change;
  const settled = settle(was, change, trip);
  return settled.ok
    ? { do: "change", was, now: { ...was, ...settled.set }, change }
    : settled.error;
}

const isStep = (one: Step | string): one is Step => typeof one !== "string";

/** One of them is done, more than one is asked, and none says why not. */
function pick(said: string, steps: (Step | string)[]): Worked {
  const may = steps.filter(isStep).slice(0, MOST);
  if (may.length > 0) return row(said, ...may);
  return why(
    steps
      .filter((step) => !isStep(step))
      .at(0)
      ?.toString() ?? "",
  );
}

/** "Dinner at Doc Ponds" changed to "Hen of the Wood" is dinner there. */
function otherName(was: Activity, to: string): PlanChange {
  const name = capital(to.replace(/^(?:a|an|the|to) (?=\S)/i, ""));
  const meal = was.title.match(/^(.*?\S) at \S/i)?.[1];
  const isPlace =
    !MEAL.test(name) && guessActivityCategory(name) === "activity";
  const title =
    was.category === "food" && isPlace
      ? `${meal ?? was.title.match(MEAL)?.[0] ?? "Dinner"} at ${name}`
      : name;
  const read = guessActivityCategory(title);
  return {
    title: capital(title),
    ...(read !== "activity" && read !== was.category && { category: read }),
    // What was known of the other place is not true of this one.
    location: null,
    url: null,
    phone: null,
    confirmation: null,
    ...(was.status === "booked" && { status: "planned" as const }),
  };
}

const BESIDE = /^(?:(?:right|just|straight|directly) )?(after|before) (.+)$/i;

/** "Right after the yoga": when that ends, or somewhere past it. */
function besidePlan(
  to: string,
  was: Activity,
  { plans, around }: Facts,
): PlanChange | null {
  const [, side, what] = to.match(BESIDE) ?? [];
  if (!what) return null;
  const others = plans.filter(({ id }) => id !== was.id);
  const [other, second] = plansCalled(what, others, around);
  if (!other?.start_time || second) return null;
  const { day, start_time, end_time } = other;
  const isAfter = side.toLowerCase() === "after";
  if (isAfter && end_time && end_time > start_time) {
    return { day, start_time: end_time };
  }
  // When it ends is not for the app to make up, only which comes first.
  const place_at = toMinutes(start_time) + (isAfter ? 1 : -1);
  return { day, start_time: null, place_at };
}

/** What "to Sunday at 2" or "to Hen of the Wood at 8" changes, or why not. */
function changeTo(
  to: string,
  was: Activity,
  facts: Facts,
): PlanChange | string {
  const { around } = facts;
  const time = besidePlan(to, was, facts) ?? newTime(to, was, around);
  if (time) return time;
  const { rest, day, outside } = readDay(plainTimes(to), {
    ...around,
    near: was.day,
  });
  if (outside) return `${outside} isn’t on this trip.`;
  const read = parseQuickActivity(rest);
  return {
    ...otherName(was, read?.title ?? to),
    ...(day && { day }),
    ...(read?.start_time && {
      start_time:
        newTime(`at ${read.start_time.slice(0, 5)}`, was, around)?.start_time ??
        read.start_time,
    }),
  };
}

/** A plan only just told, told on: "dinner at 7. Make that 8." */
function toldOn(step: PlanToAdd, to: string, facts: Facts): Step | null {
  const { draft, near } = step;
  const { start_time } = clockOf(draft);
  const was = { title: draft.title, day: draft.day ?? near, start_time };
  const time = newTime(to, was, facts.around);
  if (!time) return null;
  const picks: Picks = {
    ...step.picks,
    ...(time.day && { day: time.day }),
    ...(time.start_time && { when: { at: toMinutes(time.start_time) } }),
  };
  const now = { ...step, picks };
  return {
    ...now,
    draft: draftOf(now, facts.around),
    outside: time.day ? null : step.outside,
  };
}

/** A plan of the same day that this one may be meant for. */
function alreadyThere(draft: Draft, { plans, around }: Facts): Activity[] {
  if (!draft.day) return [];
  const day = plans.filter((plan) => plan.day === draft.day);
  const same = day.filter(
    ({ title, status }) =>
      status !== "skipped" && nameKey(title) === nameKey(draft.title),
  );
  const meal = draft.title.match(IS_MEAL)?.[1];
  return same.length > 0 || !meal ? same : plansCalled(meal, day, around);
}

const onDay = (step: PlanToAdd, day: string, around: Around): PlanToAdd => {
  const on = { ...step, picks: { ...step.picks, day } };
  return { ...on, draft: draftOf(on, around) };
};

/**
 * The plan, or first of all the same one a day later, when it would stand long
 * before what was told right before it. Then she says which. What was told
 * after that goes with it, so it asks the same.
 */
function orNextDay(step: PlanToAdd, { around, soFar }: Facts): Step[] {
  const { draft } = step;
  const told = soFar?.told ?? [];
  const last = told.at(-1);
  if (!last?.draft.day || !draft.day || !draft.isDayOpen) return [step];
  // A hotel has no hour. The train that got them there does.
  const hours = told
    .filter((one) => one.draft.day === last.draft.day)
    .flatMap((one) => standsAt(one.draft.when) ?? []);
  const before = { day: last.draft.day, at: hours.at(-1) ?? null };
  const isLater = last.picks.day === before.day && before.day > draft.day;
  const day = isLater ? before.day : draft.day;
  const next = maybeNextDay({ ...draft, day }, before, around.days);
  if (next) return [onDay(step, next, around), onDay(step, day, around)];
  return isLater ? [onDay(step, day, around), step] : [step];
}

export const plan: Way<"plan"> = (meaning, said, facts) => {
  const step = planStep(meaning, facts);
  const { draft } = step;
  if (!draft.title) return why("");
  const [there] = step.outside ? [] : alreadyThere(draft, facts);
  if (!there) return row(said, ...orNextDay(step, facts));

  const isNamed = !NO_NAME.test(draft.title);
  const change: PlanChange = {
    ...(nameKey(there.title) !== nameKey(draft.title) &&
      isNamed &&
      // "Dinner" says less than "Dinner at Doc Ponds".
      wordsOf(draft.title).length > 1 && { title: draft.title }),
    ...whenOf(draft, there),
    ...(meaning.isBooked && { status: "booked" as const }),
    ...(draft.place?.choice.location && {
      location: draft.place.choice.location,
    }),
  };
  const isSame = Object.entries(change).every(([key, value]) => {
    const was = there[key as keyof PlanFields];
    if (key === "end_time") return true;
    return typeof was === "string" && typeof value === "string"
      ? was.startsWith(value) || value.startsWith(was)
      : was === value;
  });
  if (isSame) return soAlready("On your plan already.", there);
  const changed = changeStep(there, change, facts);
  if (!isStep(changed)) return row(said, step);
  return isNamed ? row(said, changed, step) : row(said, changed);
};

const TO_A_DAY =
  /\b(?:to|until|till|for) (?:the |next |this )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|today|\p{L}+ \d{1,2})\b/iu;

/**
 * "Saturday's lunch is at 1 now" is about the lunch on Saturday, also when the
 * day was heard as part of what changes. "Lunch to Saturday" may be any lunch.
 */
function onItsDay(found: Activity[], to: string, said: string, facts: Facts) {
  if (found.length < 2 || TO_A_DAY.test(said)) return found;
  const { day } = readDay(plainTimes(to), facts.around);
  const there = found.filter((plan) => plan.day === day);
  return there.length === 1 ? there : found;
}

export const change: Way<"change"> = ({ what, to }, said, facts, before) => {
  const { around, bags, plans } = facts;
  const last = before.at(-1)?.may[0];
  if (IT.test(what)) {
    if (last?.do === "plan") {
      const told = toldOn(last, to, facts);
      return told ? instead(before, told) : why("");
    }
    if (last?.do === "change") {
      // Both changes together, against the plan as it was.
      const now = changeTo(to, last.now, facts);
      if (typeof now === "string") return why(now);
      return replaced(
        before,
        changeStep(last.was, { ...last.change, ...now }, facts),
      );
    }
    if (last?.do === "wear" || last?.do === "restyle") {
      return changeLook(what, to, said, facts, before) ?? why("");
    }
    if (last?.do !== "pack" && last?.do !== "tick") return why("");
  }

  const bag = bagCalled(to, bags);
  if (bag) {
    const items = IT.test(what)
      ? before.flatMap(({ may: [step] }) =>
          step.do === "tick" ? step.items : [],
        )
      : meantThings(what, facts).items;
    if (items.length > 0) return row(said, { do: "place", items, bag });
  }

  const found = onItsDay(plansMeant(what, plans, around), to, said, facts);
  if (found.length > 0) {
    return pick(
      said,
      found.map((was) => changeStep(was, changeTo(to, was, facts), facts)),
    );
  }
  const look = changeLook(what, to, said, facts, before);
  if (look) return look;
  // "Lunch is now at 1", and there was no lunch yet.
  const asNew = { title: what, day: around.near, start_time: null };
  const time = IT.test(what) ? null : newTime(to, asNew, around);
  const isMeal = IS_MEAL.test(what);
  if (!time || (plans.length === 0 && !isMeal)) return noPlan(what);
  const line = `${what.replace(/^(?:the|our|my)\s+/i, "")} ${to}`;
  return plan({ do: "plan", line }, said, facts, before);
};

/** The last thing told, with this in its place. */
const instead = (before: Heard[], step: Step): Worked => ({
  rows: [{ said: before.at(-1)?.said ?? "", may: [step] }],
  isInstead: true,
});
const replaced = (before: Heard[], step: Step | string): Worked =>
  isStep(step) ? instead(before, step) : why(step);

export const book: Way<"book"> = ({ what, to }, said, facts, before) => {
  const last = before.at(-1)?.may[0];
  if (IT.test(what)) {
    if (last?.do === "plan") {
      const picks: Picks = { ...last.picks, status: "booked" };
      const now = { ...last, picks };
      return instead(before, { ...now, draft: draftOf(now, facts.around) });
    }
    if (last?.do === "change") {
      const both: PlanChange = { ...last.change, status: "booked" };
      return replaced(before, changeStep(last.was, both, facts));
    }
    return why("");
  }
  const found = plansMeant(what, facts.plans, facts.around);
  if (found.length === 0) {
    const { draft } = planStep({ do: "plan", line: what }, facts);
    // "Booked the inn Friday to Sunday" is how it gets on the plan.
    const isNew = draft.category === "lodging" || !draft.isDayOpen;
    if (!to && !isNew) return noPlan(what);
    if (!to) {
      const line = what.replace(/^(?:the|our|my|a|an)\s+/i, "");
      return plan({ do: "plan", line, isBooked: true }, said, facts, before);
    }
    const line = `${what.replace(/^(?:the|our|my|a|an)\s+/i, "")} ${/^\d/.test(to) ? "at " : ""}${to}`;
    return plan({ do: "plan", line, isBooked: true }, said, facts, before);
  }
  const open = found.filter(({ status }) => status !== "booked");
  if (open.length === 0 && !to) return soAlready("Booked already.");
  return pick(
    said,
    (open.length > 0 ? open : found).map((was) =>
      changeStep(
        was,
        {
          status: "booked",
          ...(to && newTime(to, was, facts.around)),
        },
        facts,
      ),
    ),
  );
};

export const drop: Way<"drop"> = ({ what }, said, facts, before) => {
  if (IT.test(what)) {
    const last = before.at(-1)?.may[0];
    if (last?.do === "change") {
      return instead(before, { do: "drop", plan: last.was });
    }
    return why("");
  }
  const found = plansMeant(what, facts.plans, facts.around);
  if (found.length > 0) {
    return pick(
      said,
      found.map((one) => ({ do: "drop", plan: one })),
    );
  }
  const left = leave({ do: "leave", things: what }, said, facts, before);
  return "rows" in left ? left : noPlan(what);
};
