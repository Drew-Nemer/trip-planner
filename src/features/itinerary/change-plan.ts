import { takenOut } from "@/features/outfits/both-notes";
import type { Activity, ActivityStatus, Trip } from "@/lib/database.types";
import { addDays, daysBetween, formatTime, formatWeekday } from "@/lib/dates";
import { apart } from "./goers";
import { partOfDay } from "./loose-time";

/** Everything about a plan that a person can change. */
export type PlanFields = Pick<
  Activity,
  | "title"
  | "category"
  | "status"
  | "day"
  | "start_time"
  | "end_time"
  | "end_day"
  | "location"
  | "arrives_at"
  | "goes_to"
  | "url"
  | "phone"
  | "confirmation"
  | "entry"
  | "entry_ready"
  | "cancel_day"
  | "cancel_time"
  | "notes"
  | "travel_mode"
  | "travel_minutes"
  | "spare_minutes"
  | "leave_at"
  | "goers"
  | "place_at"
  | "skipped_from"
  | "on_shelf"
>;

/**
 * One change, as a person makes it: only what they touched. A plan goes to
 * the ideas and back with `placePlan`.
 */
export type PlanChange = Partial<Omit<PlanFields, "skipped_from" | "on_shelf">>;

/**
 * What changes made of plans, the first one first, for putting them back:
 * what each field `was` and what it `is` since. A phone that still has the app
 * from before sends no `is`.
 */
export type PlanBefore = {
  id: string;
  was: Partial<PlanFields>;
  is?: Partial<PlanFields>;
  /** It only made room for another plan, so nothing is said when it stays. */
  quiet?: boolean;
}[];

type Settled =
  | { ok: true; set: Partial<PlanFields> }
  /** Why it can't be, in words to show. */
  | { ok: false; error: string };

const DAY = 24 * 60;
/** Longer than this from start to end is a slip, not a plan past midnight. */
const LONGEST = 16 * 60;
/** A sleeper train or a long flight takes more. */
const LONGEST_JOURNEY = 20 * 60;

const refuse = (error: string): Settled => ({ ok: false, error });

function toMinutes(clock: string): number {
  return Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));
}

/** "00:30" for 23:45 put 45 minutes later. */
function shifted(clock: string, by: number): string {
  const at = (((toMinutes(clock) + by) % DAY) + DAY) % DAY;
  const two = (value: number) => String(value).padStart(2, "0");
  return `${two(Math.floor(at / 60))}:${two(at % 60)}`;
}

/** What a skipped plan is again once they did go, or once it has a new day. */
export function cameBackAs(
  plan: Pick<Activity, "skipped_from" | "confirmation">,
): Exclude<ActivityStatus, "skipped"> {
  return plan.skipped_from ?? (plan.confirmation ? "booked" : "planned");
}

/**
 * What one change to a plan means for the rest of it, or why it can't be.
 * The page uses it to show a change at once and the server to save it, so
 * the two can't disagree.
 *
 * A later start takes the end along. A stay that moves keeps its nights. A
 * booking number makes a plan booked. An end before the start is after
 * midnight, unless that would make it absurdly long. A plan is at an address
 * or wherever they are staying, whichever was said last.
 */
export function settle(
  plan: PlanFields,
  change: PlanChange,
  trip: Pick<Trip, "start_date" | "end_date">,
): Settled {
  const set: Partial<PlanFields> = { ...change };
  const category = set.category ?? plan.category;
  const isStay = category === "lodging";

  if (set.title !== undefined && !set.title.trim()) {
    return refuse("It needs a name.");
  }

  if (set.category !== undefined && set.category !== plan.category) {
    if (isStay) {
      set.end_day ??= addDays(set.day ?? plan.day, 1);
      set.end_time ??= null;
    } else if (plan.category === "lodging") {
      set.end_day ??= null;
      set.end_time ??= null;
    }
    // The way of travelling said what kind of journey it was.
    if (plan.category === "travel") set.travel_mode ??= null;
  }

  const from = addDays(trip.start_date, -1);
  const until = addDays(trip.end_date, 1);
  const outside = (day: string) => day < from || day > until;
  if (set.day !== undefined && set.day !== plan.day) {
    if (outside(set.day)) return refuse("That day isn’t part of this trip.");
    if (plan.end_day && set.end_day === undefined) {
      set.end_day = addDays(set.day, daysBetween(plan.day, plan.end_day));
    }
  }
  if (isStay && change.end_day) {
    if (change.end_day <= (set.day ?? plan.day)) {
      return refuse("Check-out has to be after check-in.");
    }
    if (change.end_day !== plan.end_day && outside(change.end_day)) {
      return refuse("That day isn’t part of this trip.");
    }
  }

  // A place of its own and "wherever they are staying" rule each other out,
  // and a stay is itself that place.
  if (set.location !== undefined) set.goes_to ??= null;
  if (isStay && (set.goes_to ?? plan.goes_to)) set.goes_to = null;
  if (set.goes_to) set.location = null;

  if (!isStay) {
    const refused = settleTimes(plan, set, category === "travel");
    if (refused) return refuse(refused);
  }
  if (set.start_time) set.place_at ??= null;

  if (set.travel_mode !== undefined && set.travel_mode !== plan.travel_mode) {
    // Both were typed for the way they went before.
    set.travel_minutes ??= null;
    if (plan.spare_minutes) set.spare_minutes ??= null;
  }

  const booked = () => (set.status ?? plan.status) === "booked";
  if (set.confirmation && !plan.confirmation) {
    if (set.status === undefined && /^(planned|idea)$/.test(plan.status)) {
      set.status = "booked";
    }
  }
  if (set.entry === null) set.entry_ready = false;
  if (set.entry && !plan.entry) set.entry_ready ??= booked();
  if (set.cancel_day === null) set.cancel_time = null;

  if (set.status !== undefined && set.status !== plan.status) {
    set.skipped_from =
      set.status === "skipped" && plan.status !== "skipped"
        ? plan.status
        : null;
  }

  return { ok: true, set: onlyNew(plan, set) };
}

/** Works out the times in place. Returns why they can't be, if they can't. */
function settleTimes(
  plan: PlanFields,
  set: Partial<PlanFields>,
  journey: boolean,
): string | null {
  const start = set.start_time === undefined ? plan.start_time : set.start_time;
  if (set.start_time !== undefined) {
    if (!start) {
      if (set.end_time && !journey) return "Say when it starts first.";
      set.end_time = null;
      set.leave_at ??= null;
    } else if (plan.start_time) {
      const by = toMinutes(start) - toMinutes(plan.start_time);
      if (by !== 0) {
        if (plan.end_time && set.end_time === undefined) {
          set.end_time = shifted(plan.end_time, by);
        }
        if (plan.leave_at && set.leave_at === undefined) {
          set.leave_at = shifted(plan.leave_at, by);
        }
      }
    }
  }
  // A start put before an end that was there already has to fit it too.
  const end =
    set.end_time ?? (set.start_time && !plan.start_time ? plan.end_time : null);
  // Of a journey the hour it gets in may be all that is known.
  if (end && !(journey && !start)) {
    if (!start) return "Say when it starts first.";
    const length = toMinutes(end) - toMinutes(start);
    if (length === 0) return "It can’t end the minute it starts.";
    if (length < 0 && length + DAY > (journey ? LONGEST_JOURNEY : LONGEST)) {
      return "It can’t end before it starts.";
    }
  }
  if (set.leave_at && start && toMinutes(set.leave_at) > toMinutes(start)) {
    // Moved along past midnight it says nothing any more; typed, it's a slip.
    if (set.start_time === undefined) return "That’s after it starts.";
    set.leave_at = null;
  }
  return null;
}

/** The database says "19:30:00" where a person's change says "19:30". */
const plain = (value: unknown) =>
  typeof value === "string" && /^\d\d:\d\d:\d\d$/.test(value)
    ? value.slice(0, 5)
    : value;

const isSame = (one: unknown, other: unknown) =>
  JSON.stringify(plain(one)) === JSON.stringify(plain(other));

/** Leaves out whatever the plan already says. */
function onlyNew(
  plan: PlanFields,
  set: Partial<PlanFields>,
): Partial<PlanFields> {
  return Object.fromEntries(
    Object.entries(set).filter(
      ([field, value]) =>
        value !== undefined && !isSame(value, plan[field as keyof PlanFields]),
    ),
  );
}

/** Any field a change touches, as it was. */
export function wasBefore(
  plan: PlanFields,
  set: Partial<PlanFields>,
): Partial<PlanFields> {
  return Object.fromEntries(
    Object.keys(set).map((field) => [field, plan[field as keyof PlanFields]]),
  );
}

/** A change as its Undo needs it, or none when the plan says all of it. */
export function toUndo(
  plan: PlanFields & Pick<Activity, "id">,
  set: Partial<PlanFields>,
): PlanBefore {
  const is = onlyNew(plan, set);
  if (Object.keys(is).length === 0) return [];
  return [{ id: plan.id, was: wasBefore(plan, is), is }];
}

/**
 * What takes back a change that was not saved. Whatever was changed once more
 * since then stays.
 */
export function takingBack(
  now: PlanFields,
  set: Partial<PlanFields>,
  was: PlanFields,
): Partial<PlanFields> {
  const still = Object.entries(set).filter(
    ([field, value]) => now[field as keyof PlanFields] === value,
  );
  return wasBefore(was, Object.fromEntries(still));
}

/**
 * What a plan gets back when changes to it are undone, the last one first.
 * Whatever somebody changed since then stays as it is, and is named in
 * `stays`. What one change did belongs together, so it goes back as a whole
 * or not at all: only of a note can a part be taken out.
 */
export function puttingBack(
  plan: PlanFields,
  changes: PlanBefore,
): { set: Partial<PlanFields>; stays: "note" | "plan" | null } {
  const oldest = Object.assign(
    {},
    ...changes.toReversed().map((one) => one.was),
  );
  // Undone already: the answer that said so got lost.
  if (Object.keys(onlyNew(plan, oldest)).length === 0) {
    return { set: {}, stays: null };
  }
  let now = plan;
  const left = new Set<"note" | "plan">();
  for (const { was, is } of changes.toReversed()) {
    if (!is) {
      now = { ...now, ...was };
      continue;
    }
    const { notes, ...others } = was;
    const before = { ...now, ...others };
    const isStill = Object.keys(others).every((field) =>
      isSame(now[field as keyof PlanFields], is[field as keyof PlanFields]),
    );
    // Its nights may have been given another end meanwhile.
    if (isStill && (!before.end_day || before.end_day >= before.day)) {
      now = before;
    } else left.add("plan");
    if (notes === undefined) continue;
    const note = takenOut(notes ?? "", is.notes ?? "", now.notes ?? "");
    if (note === null) left.add("note");
    else now = { ...now, notes: note || null };
  }
  return {
    set: onlyNew(plan, now),
    stays: left.has("plan") ? "plan" : left.has("note") ? "note" : null,
  };
}

/** Says what an Undo left as it is. */
export function staysWords(
  title: string,
  stays: "note" | "plan",
  /** Whether it put something else back. */
  isPartly: boolean,
): string {
  const what = stays === "note" ? `the note of ${title}` : title;
  return isPartly
    ? `Put back, but ${what} has changed since, so that part stays as it is now`
    : `${what[0].toUpperCase()}${what.slice(1)} has changed since, so it stays as it is now`;
}

/**
 * The stays a new one ends. Checking in somewhere on Thursday means the
 * nights at the place before it stop on Thursday.
 */
export function endedBy<
  Stay extends Pick<
    Activity,
    "id" | "category" | "status" | "day" | "end_day" | "on_shelf"
  >,
>(stay: Pick<Activity, "id" | "status" | "day">, plans: Stay[]): Stay[] {
  if (stay.status === "idea" || stay.status === "skipped") return [];
  return plans.filter(
    (other) =>
      other.id !== stay.id &&
      other.category === "lodging" &&
      other.status !== "idea" &&
      other.status !== "skipped" &&
      !other.on_shelf &&
      other.end_day !== null &&
      other.day < stay.day &&
      stay.day < other.end_day,
  );
}

type Clashing = Pick<
  Activity,
  | "id"
  | "title"
  | "category"
  | "status"
  | "day"
  | "start_time"
  | "end_time"
  | "goers"
  | "on_shelf"
>;

/** From when to when a plan lasts, in minutes of its day, or null. */
function stretch(plan: Clashing): [number, number] | null {
  if (
    !plan.start_time ||
    !plan.end_time ||
    plan.category === "lodging" ||
    plan.status === "idea" ||
    plan.status === "skipped" ||
    plan.on_shelf
  ) {
    return null;
  }
  const start = toMinutes(plan.start_time);
  const end = toMinutes(plan.end_time);
  return [start, end < start ? end + DAY : end];
}

/** The first plan of the same day that is on at the same time, for someone who goes to both. */
export function clashWith<Plan extends Clashing>(
  plan: Clashing,
  plans: Plan[],
  /** Whether two plans are for different people: see `apartFor`. */
  forOthers: (one: Clashing, other: Clashing) => boolean = (one, other) =>
    apart(one.goers, other.goers),
): Plan | null {
  const mine = stretch(plan);
  if (!mine) return null;
  return (
    plans.find((other) => {
      if (other.id === plan.id || other.day !== plan.day) return false;
      const theirs = stretch(other);
      if (!theirs || forOthers(plan, other)) return false;
      return mine[0] < theirs[1] && theirs[0] < mine[1];
    }) ?? null
  );
}

/** The fields that make up one thing about a plan, and what it is called. */
const THINGS: { says: string; fields: (keyof PlanFields)[] }[] = [
  { says: "the place of", fields: ["location", "goes_to", "arrives_at"] },
  { says: "who goes to", fields: ["goers"] },
  { says: "the note of", fields: ["notes"] },
  {
    says: "the booking of",
    fields: [
      "status",
      "confirmation",
      "entry",
      "entry_ready",
      "phone",
      "url",
      "cancel_day",
      "cancel_time",
    ],
  },
  {
    says: "the way to",
    fields: ["travel_mode", "travel_minutes", "spare_minutes", "leave_at"],
  },
];

/** These have words of their own, or stand for the whole plan. */
const NOT_ONE_THING = ["title", "category", "end_day", "end_time"] as const;

/** "Changed the place of Dinner", or without the place if there was more. */
function changedThing(was: PlanFields, now: PlanFields): string {
  // Whatever the server keeps besides, like where an address is on the map,
  // is nothing that a person changed.
  const all = THINGS.flatMap(({ fields }) => fields);
  const changed = [...all, ...NOT_ONE_THING].filter(
    (field) =>
      JSON.stringify(plain(was[field] ?? null)) !==
      JSON.stringify(plain(now[field] ?? null)),
  );
  const only = (fields: (keyof PlanFields)[]) =>
    changed.length > 0 && changed.every((field) => fields.includes(field));
  const { title, end_day: last, end_time: end } = now;

  if (only(["title"])) return `Renamed to ${title}`;
  if (only(["end_day", "end_time"])) {
    const at = end && formatTime(end);
    if (now.category === "lodging" && last) {
      return `Check-out is ${formatWeekday(last)}${at ? `, ${at}` : ""} now`;
    }
    return at ? `Ends at ${at} now` : "No set end now";
  }
  const thing = THINGS.find(({ fields }) => only(fields));
  return thing ? `Changed ${thing.says} ${title}` : `Changed ${title}`;
}

/** What to say once a plan has been changed, beside the button to undo it. */
export function changedWords(
  was: PlanFields,
  now: PlanFields,
  more: {
    /** Name of a plan, or of another stay, that it now overlaps. */
    clash: string | null;
    /** Names of the stays that now end when this one starts. */
    ended: string[];
    /** Someone else wrote in its note at the same time. */
    bothNotes?: boolean;
  },
): string {
  const at = now.start_time?.slice(0, 5) ?? null;
  const before = was.start_time?.slice(0, 5) ?? null;
  const part = partOfDay(now)?.toLowerCase() ?? null;
  const moved =
    now.day !== was.day ||
    at !== before ||
    part !== (partOfDay(was)?.toLowerCase() ?? null);
  const said = [
    moved
      ? movedWords(was.day, before, now.day, at, part)
      : changedThing(was, now),
    // Only the app's copy moved. Whoever took the booking doesn't know.
    moved &&
      (was.skipped_from ?? was.status) === "booked" &&
      "The booking itself isn’t changed",
    more.clash && `Overlaps ${more.clash}`,
    more.ended.length > 0 &&
      `${more.ended.join(" and ")} now ends ${formatWeekday(now.day)}`,
    more.bothNotes && "Both of your notes are kept",
  ].filter(Boolean);
  return said.join(". ");
}

/** Only what is new: a plan that gets its first time has not moved. */
function movedWords(
  wasOn: string,
  wasAt: string | null,
  day: string,
  at: string | null,
  /** "evening", for a plan with no more than that. */
  part: string | null,
): string {
  const isMeal = part === "lunch" || part === "dinner";
  if (day !== wasOn) {
    const on = `Moved to ${formatWeekday(day)}`;
    if (at) return `${on}, ${formatTime(at)}`;
    return part ? `${on}${isMeal ? ", around" : ""} ${part}` : on;
  }
  if (!at && part) return isMeal ? `Now around ${part}` : `Now in the ${part}`;
  if (!at) return "No set time now";
  return `${wasAt ? "Moved to" : "Now at"} ${formatTime(at)}`;
}
