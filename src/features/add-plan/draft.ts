import { isMoment, planKind } from "@/features/itinerary/kinds";
import {
  parseQuickActivity,
  type QuickActivity,
} from "@/features/itinerary/quick-add";
import type { ActivityCategory, ActivityStatus } from "@/lib/database.types";

/** The six kinds a plan is added as, one picture each. */
export const KINDS = [
  "meal",
  "activity",
  "travel",
  "stay",
  "todo",
  "idea",
] as const;
export type Kind = (typeof KINDS)[number];

/** Free time a plan can go in. Minutes after midnight. */
export type Slot = { at: number; until: number | null };

/**
 * What was picked by hand, which always wins over what the words say. A key
 * that is there with null is a choice too: no time, or no length.
 */
export type Picks = {
  kind?: Kind;
  day?: string;
  at?: number | null;
  length?: number | null;
};

/** The plan as it stands while it is being typed. */
export type Draft = {
  title: string;
  /** Null until there are words to tell it from, or it is picked. */
  kind: Kind | null;
  category: ActivityCategory;
  status: ActivityStatus;
  day: string;
  at: number | null;
  /** In minutes, or null for a moment and for a plan with no end. */
  length: number | null;
  /** How it is reached, when the line says so. */
  travelMode: QuickActivity["travel_mode"];
};

/** When a meal is, unless the words or the gap say otherwise. */
const MEALS: [RegExp, number][] = [
  [/\bbreakfast\b/i, 8 * 60],
  [/\bbrunch\b/i, 10 * 60 + 30],
  [/\blunch\b/i, 12 * 60 + 30],
  [/\b(dinner|supper)\b/i, 19 * 60],
  [/\b(drinks?|cocktails?|bar)\b/i, 17 * 60],
  [/\bnightcap\b/i, 21 * 60],
];
const CHECK_IN = 15 * 60;
const CHECK_OUT = 11 * 60;
const QUARTER = 15;

export const CHECKING_OUT = /\bcheck(ing)?[\s-]*out\b/i;

function kindOf(read: QuickActivity): Kind {
  if (read.status === "idea") return "idea";
  if (read.category === "food") return "meal";
  if (read.category === "travel") return "travel";
  if (read.category === "lodging") return "stay";
  return "activity";
}

/** The plan's own category for a kind picked by hand. */
function categoryFor(
  kind: Kind | undefined,
  read: ActivityCategory,
): ActivityCategory {
  switch (kind) {
    case "meal":
      return "food";
    case "travel":
      return "travel";
    case "stay":
      return "lodging";
    case "todo":
      return "other";
    case "activity":
      // "Photos at the ranch" stays a photo plan; dinner made an activity
      // does not stay a meal.
      return ["activity", "photo", "downtime"].includes(read)
        ? read
        : "activity";
    default:
      return read;
  }
}

/** How long a plan like this usually is, or null for a moment. */
export function usualLength(
  plan: Pick<Draft, "title" | "category">,
): number | null {
  if (isMoment({ ...plan, end_time: null })) return null;
  if (plan.category === "food") {
    return /\b(dinner|supper)\b/i.test(plan.title) ? 120 : 60;
  }
  return ["activity", "photo"].includes(plan.category) ? 120 : 60;
}

const roundUp = (minutes: number) => Math.ceil(minutes / QUARTER) * QUARTER;
const minutesOf = (clock: string) =>
  Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

/** The start of the first free time this fits in, from `after` on. */
function firstFit(slots: Slot[], length: number, after: number) {
  for (const slot of slots) {
    const at = roundUp(Math.max(slot.at, after));
    if (at + length <= (slot.until ?? 23 * 60)) return at;
  }
  return null;
}

/**
 * The plan as far as it is known: read from the words, then filled in with
 * what is usual, so the day, the time and the length are never blank fields.
 */
export function readDraft(
  text: string,
  picks: Picks,
  where: {
    /** The gap the plan was started from, if it was. */
    gap: (Slot & { day: string }) | null;
    openOn: string;
    /** The free time of each day. */
    free: Record<string, Slot[]>;
    /** Minutes now, when a day is today. */
    now: { day: string; minutes: number } | null;
  },
): Draft {
  const read = parseQuickActivity(text);
  const title = read?.title ?? "";
  const kind = picks.kind ?? (read ? kindOf(read) : null);
  const category = categoryFor(picks.kind, read?.category ?? "activity");
  const day = picks.day ?? where.gap?.day ?? where.openOn;
  // A gap belongs to its own day: on another one it says nothing.
  const gap = where.gap?.day === day ? where.gap : null;
  const usual = usualLength({ title, category });
  const typedAt = read?.start_time ? minutesOf(read.start_time) : null;

  const fits = (at: number) =>
    !gap || (at >= gap.at && at < (gap.until ?? 24 * 60));
  const usualTime = (): number | null => {
    if (kind === "todo" || kind === "idea") return gap ? roundUp(gap.at) : null;
    if (category === "lodging") {
      return CHECKING_OUT.test(title) ? CHECK_OUT : CHECK_IN;
    }
    const meal =
      category === "food" && MEALS.find(([words]) => words.test(title))?.[1];
    if (meal && fits(meal)) return meal;
    if (gap) return roundUp(gap.at);
    return firstFit(
      where.free[day] ?? [],
      usual ?? QUARTER,
      where.now?.day === day ? where.now.minutes : 0,
    );
  };
  const at = picks.at !== undefined ? picks.at : (typedAt ?? usualTime());

  const usualUntil = (): number | null => {
    if (at === null || usual === null) return null;
    // Only as long as the gap it was started in has room for.
    const room =
      gap?.until && at >= gap.at && at < gap.until ? gap.until - at : null;
    return room !== null && room >= QUARTER ? Math.min(usual, room) : usual;
  };
  const typedLength =
    read?.start_time && read.end_time
      ? minutesOf(read.end_time) - minutesOf(read.start_time)
      : null;
  const length =
    at === null
      ? null
      : picks.length !== undefined
        ? picks.length
        : (typedLength ?? usualUntil());

  return {
    title,
    kind,
    category,
    status: kind === "idea" ? "idea" : "planned",
    day,
    at,
    length,
    travelMode: read?.travel_mode ?? null,
  };
}

/** A name for a plan that was given a kind and no words yet. */
export const UNNAMED: Record<Kind, string> = {
  meal: "Meal",
  activity: "Activity",
  travel: "Travel",
  stay: "Place to stay",
  todo: "To-do",
  idea: "Idea",
};

/** What the draft is called where it stands in the day. */
export function draftName(draft: Pick<Draft, "title" | "kind">): string {
  return draft.title || (draft.kind ? UNNAMED[draft.kind] : "New plan");
}

/** "1 hour", "1 hr 30 min", "45 min". */
export function lengthWords(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest) return `${hours} hr ${rest} min`;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}

/** The label of what it will be, such as "Dinner", for a screen reader. */
export const draftKind = (draft: Pick<Draft, "title" | "category">) =>
  planKind(draft).label;
