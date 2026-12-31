/** What she says of plans: new ones, changed ones, booked ones, dropped ones. */

import { maybeNextDay, standsAt } from "@/features/add-plan/ask-first";
import { clockOf } from "@/features/add-plan/booking";
import { type Around, readDay } from "@/features/add-plan/day-in-line";
import {
  type Draft,
  nightAfter,
  type Picks,
  partAt,
  readDraft,
} from "@/features/add-plan/draft";
import { inTrip } from "@/features/add-plan/in-trip";
import { ofStay, sideOf, stayNotes } from "@/features/add-plan/of-stay";
import { notesOf, withoutArrival } from "@/features/add-plan/shorten";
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
import { DAY_MINUTES, toClock, toMinutes } from "@/features/itinerary/slots";
import { partOf } from "@/features/outfits/place";
import { nameKey } from "@/features/packing/words";
import { knownPlaces } from "@/features/places/known";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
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
import { amountsOf, countIn } from "./how-many";
import { newTime } from "./new-time";
import { plainTimes, withoutTickets } from "./spoken";
import type { Heard, PlanToAdd, Step } from "./steps";
import { mealIn, thereAlready } from "./there-already";
import { changeLook } from "./told-pieces";
import { leave, meantThings } from "./told-things";
import { endSaid } from "./words";

const RESERVED =
  /\s*\b(?:reservations?|booked|reserved|tickets?(?= (?:for|to)\b))\b(?: (?:for|to)\b)?/gi;
const MEAL = /\b(breakfast|brunch|lunch|dinner|supper)\b/i;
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

/** The day of the plan that was talked of last. */
function dayBefore({ soFar }: Facts): string | null {
  const last = soFar?.plan;
  if (!last) return null;
  return "do" in last ? last.near : last.day;
}

/** Right after the plan that was told before it, if that is that day. */
function hourBefore({ day, category }: Draft, { soFar }: Facts) {
  if (category === "lodging") return null;
  // "Dinner at 8, then live music", and that dinner is on the plan already.
  const there = soFar?.plan;
  if (there && !("do" in there)) {
    const ends = there.end_time ?? there.start_time;
    if (!ends || there.day !== day) return null;
    return Math.min(toMinutes(ends) + 1, DAY_MINUTES - 1);
  }
  const last = soFar?.told.at(-1)?.draft;
  if (!last?.when || last.day !== day) return null;
  const { when, length } = last;
  if ("by" in when) return null;
  // About when that is over. It only says which part of the day comes next.
  const over =
    "at" in when
      ? when.at + (length ?? 0)
      : (when.after ?? looseTimeStart(when.part));
  return Math.min(over + 1, DAY_MINUTES - 1);
}

/** The plan a line makes, as the add panel would read it. */
function planStep(
  { line, near, isDaySaid, note, isBooked, isStay, out, isNext }: Of<"plan">,
  facts: Facts,
): PlanToAdd {
  const on = near ?? dayBefore(facts) ?? facts.around.near;
  const around = { ...facts.around, near: on };
  const { outside } = readDay(line, around);
  const said = outside ? withoutDay(line, outside) : line;
  const alone =
    (isBooked ? withoutTickets(said).replace(RESERVED, "") : said).trim() ||
    line;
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
    ...(isBooked !== undefined && { status: isBooked ? "booked" : "planned" }),
    ...(isDaySaid && near && { day: near }),
    ...(isStay && { kind: "stay" }),
    ...(out && { out: toMinutes(out) }),
  };
  const place = placeOf(readDraft(text, picks, around), facts);
  if (place) picks.place = place;
  if (picks.day) {
    const { when } = readDraft(text, picks, around);
    const at = when && "at" in when ? when.at : null;
    picks.day = nightAfter(picks.day, at, line, around.days) ?? picks.day;
  }
  const read = readDraft(text, picks, around);
  const after = isNext && !read.when && hourBefore(read, facts);
  if (after) picks.when = { part: partAt(after), after };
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
export function besidePlan(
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

const withPicks = (step: PlanToAdd, picks: Picks, { around }: Facts) => {
  const now = { ...step, picks: { ...step.picks, ...picks } };
  return { ...now, draft: draftOf(now, around) };
};

/** The hour a plan is at, or null while it has none. */
const hourOf = ({ when }: Draft) => (when && "at" in when ? when.at : null);

const inPlaceOf = (was: PlanToAdd, now: PlanToAdd, said: string): Worked => ({
  rows: [{ said, may: [now] }],
  insteadOf: was,
});

const joined = (...notes: (string | undefined)[]) =>
  notesOf(notes.filter((one) => one !== undefined)) ?? undefined;

/** "Museum on Saturday. The museum is at 10" is one plan, told in two goes. */
function saidAgain(step: PlanToAdd, said: string, facts: Facts): Worked | null {
  const last = facts.soFar?.told.at(-1);
  const { draft, picks } = step;
  if (!last || nameKey(last.draft.title) !== nameKey(draft.title)) return null;
  const at = hourOf(draft);
  const first = hourOf(last.draft);
  const { arrives } = draft;
  const isOneDay = last.draft.day === draft.day || last.draft.isDayOpen;
  if (!isOneDay || (at !== null && first !== null)) return null;
  // Two that get in at other hours are two journeys.
  const end = last.draft.arrives ?? endSaid(last.draft);
  if (arrives !== null && end !== null && end % DAY_MINUTES !== arrives) {
    return null;
  }
  // "The flight is at 9. The flight lands at 11:30": it still leaves at 9.
  const takes =
    first === null || arrives === null
      ? null
      : (arrives - first + DAY_MINUTES) % DAY_MINUTES;
  const note = takes ? withoutArrival(draft.note) : draft.note;
  const now = withPicks(
    { ...last, note: joined(last.note, note ?? undefined) },
    {
      ...(!draft.isDayOpen && { day: draft.day }),
      ...(draft.when && first === null && { when: draft.when }),
      ...(takes && { length: takes }),
      ...(picks.status && { status: picks.status }),
      ...(draft.place && { place: draft.place }),
    },
    facts,
  );
  return inPlaceOf(last, now, said);
}

const WAKES = /^(?:(?:wake|get|waking|getting) up|alarm)\b/i;
/** What the morning starts with, right when they are up. */
const FIRST_THING =
  /^(?:breakfast|coffee|getting (?:ready|dressed)|sunrise)\b/i;
const NOON = 12 * 60;

/** "Wake up at 7, breakfast at 8": that is the breakfast, and up at seven. */
function afterWaking(
  step: PlanToAdd,
  said: string,
  facts: Facts,
): Worked | null {
  const last = facts.soFar?.told.at(-1);
  if (!last || !WAKES.test(last.draft.title)) return null;
  const { draft } = step;
  const at = hourOf(draft);
  if (last.draft.day !== draft.day || (at ?? 0) > NOON) return null;
  const up = hourOf(last.draft);
  const waking = `${last.draft.title}${up === null ? "" : ` at ${formatTime(toClock(up))}`}`;
  const now = withPicks(
    { ...step, note: joined(waking, step.note) },
    up !== null && at === null && FIRST_THING.test(draft.title)
      ? { when: { at: up } }
      : {},
    facts,
  );
  return inPlaceOf(last, now, said);
}

/**
 * "Check in at 3" and "check out Sunday at 11", which are the hours of the
 * place they stay at: the one just told, or the one on the trip already.
 */
function onTheStay(
  { draft }: PlanToAdd,
  said: string,
  facts: Facts,
): Worked | null {
  const { day, when, isDayOpen } = draft;
  const at = when && "at" in when ? when.at : null;
  const stays = facts.soFar?.told.filter(
    (one) => one.draft.category === "lodging" && !sideOf(one.draft),
  );
  // Its name again, with an hour, is when they check in there.
  const again =
    draft.category === "lodging"
      ? stays?.findLast(
          (one) => nameKey(one.draft.title) === nameKey(draft.title),
        )
      : undefined;
  const side = sideOf(draft) ?? (again && at !== null ? "in" : null);
  const told = side ? (again ?? stays?.at(-1)) : undefined;
  if (told) {
    const from = told.draft.day;
    const isLater = !isDayOpen && day !== null && from !== null && day > from;
    // Another day than theirs is about another place.
    if (side === "in" && !isDayOpen && day !== from) return null;
    if (side === "out" && !isDayOpen && !isLater) return null;
    const now = withPicks(
      { ...told, note: joined(told.note, draft.note ?? undefined) },
      {
        ...(side === "in" && at !== null && { when: { at } }),
        ...(side === "out" && at !== null && { out: at }),
        ...(side === "out" && isLater && { until: day }),
        ...(draft.out !== null && { out: draft.out }),
      },
      facts,
    );
    return inPlaceOf(told, now, said);
  }
  const about = ofStay(draft, facts.plans);
  if (!about) return null;
  const time = at === null ? null : toClock(at);
  const was = about.stay[about.side === "in" ? "start_time" : "end_time"];
  const isNew = time !== null && !was?.startsWith(time);
  const change = {
    ...(isNew &&
      (about.side === "in" ? { start_time: time } : { end_time: time })),
    ...stayNotes(about.stay.notes, draft.note),
  };
  if (Object.keys(change).length === 0) {
    return soAlready("On your plan already.", about.stay);
  }
  return pick(said, [changeStep(about.stay, change, facts)]);
}

/** "Right after the yoga", "before the concert", "before that". */
const BESIDE_SAID =
  /(?:^|[\s,]+)(?:and )?(?:(right|just|straight|directly|immediately) )?(after|before) (that\b|(?:the |our |my )?(?!breakfast\b|brunch\b|lunch\b|dinner\b|supper\b|that\b|we\b|i\b|it\b|they\b|\d)\p{L}[\p{L}' -]*?(?=$|[,.;]| (?:at|on|with|for|in) ))/iu;

/**
 * A plan told by the one it stands beside is on that day, and starts when that
 * ends, if that is known. Otherwise the words go to its details: when it is
 * over is not for the app to make up.
 */
function besideStep(
  meaning: Of<"plan"> & { do: "plan" },
  said: string,
  facts: Facts,
): PlanToAdd | null {
  const [phrase, right, side = "", what = ""] = said.match(BESIDE_SAID) ?? [];
  if (!phrase || /\bat \d|\bnoon\b/i.test(plainTimes(said))) return null;
  const isAfter = side.toLowerCase() === "after";
  const isThat = /^that$/i.test(what);
  const told = isThat ? facts.soFar?.told.at(-1) : toldAs(what, facts);
  const [there, second] =
    told || isThat ? [] : plansCalled(what, facts.plans, facts.around);
  if (second || !(told || there)) return null;
  const day = told ? told.draft.day : there.day;
  const named = readDay(plainTimes(said), facts.around).day;
  if (!day || (named && named !== day)) return null;
  const ends = told
    ? endSaid(told.draft)
    : there.end_time && toMinutes(there.end_time);
  const isNext = isAfter && Boolean(right) && typeof ends === "number";
  const name = told ? told.draft.title : there.title;
  const words = `${right ? `${capital(right)} ${side}` : capital(side)} ${name}`;
  const line = parseQuickActivity(
    readDay(meaning.line.replace(phrase, " "), facts.around).rest,
  )?.title.replace(/^(?:a|an|the|some) (?=\S)/i, "");
  if (!line) return null;
  const step = planStep(
    { ...meaning, line, near: day, note: joined(meaning.note, words) },
    facts,
  );
  return withPicks(step, { day, when: isNext ? { at: ends } : null }, facts);
}

export const plan: Way<"plan"> = (meaning, said, facts, before) => {
  const step = besideStep(meaning, said, facts) ?? planStep(meaning, facts);
  const { draft } = step;
  if (!draft.title) return why("");
  if (!step.outside) {
    const joins =
      onTheStay(step, said, facts) ??
      saidAgain(step, said, facts) ??
      afterWaking(step, said, facts);
    if (joins) return joins;
  }
  if (facts.about && !facts.soFar?.told.length) {
    return ofPicked(facts.about, step, said, meaning, facts, before);
  }
  const { plans: found, isStated } =
    step.outside || !draft.day
      ? { plans: [], isStated: false }
      : thereAlready(
          // After "on Saturday we ski" it is Saturday's.
          { ...draft, isDayOpen: draft.isDayOpen && !meaning.near },
          said,
          facts.plans,
          facts.around,
        );
  if (found.length === 0) return row(said, ...orNextDay(step, facts));

  const isNamed = !NO_NAME.test(draft.title);
  const changes = (isStated ? found : found.slice(0, 1)).map((there) =>
    asChange(there, step, { isNamed, isStated }, meaning, facts),
  );
  const same = changes.find(({ isSame }) => isSame);
  if (same) return soAlready("On your plan already.", same.there);
  const may = changes
    .flatMap(({ step }) => (isStep(step) ? step : []))
    .slice(0, MOST - 1);
  if (may.length === 0) return row(said, step);
  return isNamed ? row(said, ...may, step) : row(said, ...may);
};

/** What a line that reads like a new plan changes about one that is there. */
function asChange(
  there: Activity,
  { draft }: PlanToAdd,
  { isNamed, isStated }: { isNamed: boolean; isStated: boolean },
  meaning: Of<"plan">,
  facts: Facts,
) {
  const change: PlanChange = {
    ...(nameKey(there.title) !== nameKey(draft.title) &&
      isNamed &&
      // "The coach comes at 3" gives it no other name.
      !isStated &&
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
    if (typeof was !== "string" || typeof value !== "string") {
      return was === value;
    }
    // "Dinner at the Red Fox" says more than the "Dinner" that is there.
    const saysMore = value.startsWith(was) && key !== "title";
    return was.startsWith(value) || saysMore;
  });
  return { there, isSame, step: changeStep(there, change, facts) };
}

/** "10 AM - 12 PM": its end was said too, and is no guess. */
const SAYS_END = /\d[^,]* (?:-|to|until) \d/i;

/**
 * A line that reads like a new plan, said of the one she picked: another
 * place, another name, or more about it. With a name that has nothing of that
 * plan it may be a new one after all, so then she is asked.
 */
function ofPicked(
  about: Activity,
  step: PlanToAdd,
  said: string,
  meaning: Of<"plan">,
  facts: Facts,
  before: Heard[],
): Worked {
  const { draft } = step;
  const last = before.at(-1)?.may[0];
  const so = last?.do === "change" ? last : null;
  const words = wordsOf(draft.title);
  const isItself = wordsOf(about.title).some((word) => words.includes(word));
  const { title, ...other } = otherName(about, draft.title);
  const { end_time, ...when } = whenOf(draft, about);
  const change: PlanChange = {
    ...so?.change,
    ...(!isItself
      ? { ...other, title }
      : words.length > wordsOf(about.title).length && { title: draft.title }),
    ...(!draft.isDayOpen && draft.day && { day: draft.day }),
    ...when,
    ...(end_time && SAYS_END.test(meaning.line) && { end_time }),
    ...(meaning.isBooked && { status: "booked" as const }),
    ...(draft.place?.choice.location && {
      location: draft.place.choice.location,
    }),
    ...(meaning.note && {
      notes: notesOf([about.notes ?? "", meaning.note]),
    }),
  };
  const changed = changeStep(about, change, facts);
  if (isItself) return so ? replaced(before, changed) : pick(said, [changed]);
  return pick(said, [changed, step]);
}

const TO_A_DAY =
  /\b(?:to|until|till|for) (?:the |next |this )?(?:(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|today|\p{L}+ \d{1,2})\b/iu;

/**
 * "Saturday's lunch is at 1 now" is about the lunch on Saturday, also when the
 * day was heard as part of what changes. "Lunch to Saturday" may be any lunch.
 */
function onItsDay(
  found: Activity[],
  what: string,
  to: string,
  said: string,
  { around }: Facts,
) {
  if (found.length < 2) return found;
  const words = plainTimes(said).replace(/day's\b/gi, "day");
  const [name = ""] = wordsOf(what);
  const at = words.toLowerCase().indexOf(name);
  // "For Saturday, lunch at 1": what stands before its name is its own day.
  const before =
    name && at > 0 ? readDay(words.slice(0, at), around).day : null;
  const named =
    before ??
    (TO_A_DAY.test(said) ? null : readDay(plainTimes(to), around).day);
  const there = found.filter((plan) => plan.day === named);
  return there.length === 1 ? there : found;
}

/** A plan told a moment ago that goes by this name. */
const toldAs = (what: string, { soFar }: Facts) => {
  const words = wordsOf(what);
  if (words.length === 0) return undefined;
  return soFar?.told.findLast(({ draft }) => {
    const inside = wordsOf(draft.title);
    return words.every((word) => inside.includes(word));
  });
};

export const change: Way<"change"> = (
  { what, to, ends, isName },
  said,
  facts,
  before,
) => {
  const { around, bags, plans } = facts;
  const count = isName ? null : countIn(to);
  // "Change the sweaters to two" is no hour of theirs.
  if (
    count &&
    !IT.test(what) &&
    plansCalled(what, plans, around).length === 0
  ) {
    const amounts = amountsOf(what, facts, () => count).slice(0, MOST);
    if (amounts.length > 0) return row(said, ...amounts);
  }
  // "Check out is at 11" is no plan to change, but the stay's last hour.
  if (/^check(?:ing)?[\s-]*(?:in|out)$/i.test(what.trim())) {
    const at = ends ? ` at ${formatTime(ends)}` : "";
    const line = `${what} ${/^\d/.test(to) ? "at " : ""}${to}${at}`;
    return plan({ do: "plan", line }, said, facts, before);
  }
  const justTold = IT.test(what) ? undefined : toldAs(what, facts);
  if (justTold) {
    const isStay = justTold.draft.category === "lodging";
    const now = to ? toldOn(justTold, to, facts) : justTold;
    if (now?.do === "plan") {
      const out = isStay && ends ? { out: toMinutes(ends) } : {};
      return inPlaceOf(justTold, withPicks(now, out, facts), said);
    }
  }
  const last = before.at(-1)?.may[0];
  if (IT.test(what)) {
    if (last?.do === "plan") {
      const told = toldOn(last, to, facts);
      return told ? instead(before, told) : why("");
    }
    if (last?.do === "change") {
      // Both changes together, against the plan as it was.
      const now = isName
        ? { title: capital(to) }
        : to || !ends
          ? changeTo(to, last.now, facts)
          : {};
      if (typeof now === "string") return why(now);
      const end = ends && { end_time: ends };
      return replaced(
        before,
        changeStep(last.was, { ...last.change, ...now, ...end }, facts),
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

  const all = plansMeant(what, plans, around);
  const found = onItsDay(all, what, to, said, facts);
  if (found.length > 0) {
    return pick(
      said,
      found.map((was) => {
        if (isName) return changeStep(was, { title: capital(to) }, facts);
        const now = to ? changeTo(to, was, facts) : {};
        const isWhole = typeof now === "string" || !ends;
        return changeStep(
          was,
          isWhole ? now : { ...now, end_time: ends },
          facts,
        );
      }),
    );
  }
  if (!to || isName) return noPlan(what);
  const look = changeLook(what, to, said, facts, before);
  if (look) return look;
  // "Lunch is now at 1", and there was no lunch yet.
  const asNew = { title: what, day: around.near, start_time: null };
  const time = IT.test(what) ? null : newTime(to, asNew, around);
  const isMeal = mealIn(what) !== null;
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

export const book: Way<"book"> = (
  { what, to, isNotYet },
  said,
  facts,
  before,
) => {
  const last = before.at(-1)?.may[0];
  if (IT.test(what)) {
    if (last?.do === "plan") {
      const status = isNotYet ? "planned" : "booked";
      const picks: Picks = { ...last.picks, status };
      const now = { ...last, picks };
      return instead(before, { ...now, draft: draftOf(now, facts.around) });
    }
    if (last?.do === "change") {
      if (isNotYet && last.now.status !== "booked") {
        return soAlready("Not booked yet, as it stands.");
      }
      const both: PlanChange = {
        ...last.change,
        ...(to && newTime(to, last.now, facts.around)),
        status: isNotYet ? "planned" : "booked",
      };
      return replaced(before, changeStep(last.was, both, facts));
    }
    return why("");
  }
  const found = plansMeant(what, facts.plans, facts.around);
  if (isNotYet) {
    const wrong = found.filter(({ status }) => status === "booked");
    if (found.length === 0) return noPlan(what);
    if (wrong.length === 0) return soAlready("Not booked yet, as it stands.");
    return pick(
      said,
      wrong.map((was) => changeStep(was, { status: "planned" }, facts)),
    );
  }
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
