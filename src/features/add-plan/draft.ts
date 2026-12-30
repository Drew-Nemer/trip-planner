import { isMoment } from "@/features/itinerary/kinds";
import type { ByAMeal, LooseTime } from "@/features/itinerary/loose-time";
import {
  parseQuickActivity,
  type QuickActivity,
} from "@/features/itinerary/quick-add";
import { DAY_MINUTES, toMinutes } from "@/features/itinerary/slots";
import { readPlace } from "@/features/places/known";
import type { PickedPlace } from "@/features/places/use-places";
import type {
  Activity,
  ActivityCategory,
  ActivityStatus,
} from "@/lib/database.types";
import { addDays } from "@/lib/dates";
import type { Around } from "./day-in-line";
import { readLine } from "./line";
import { notesOf, setAside, shorten } from "./shorten";

/** The kinds of plan, one picture each. */
export const KINDS = ["meal", "activity", "travel", "stay"] as const;
export type Kind = (typeof KINDS)[number];

/** Free time a plan is started in. Minutes after midnight. */
export type Slot = { at: number; until: number | null };
export type Gap = Slot & { day: string };

/** When a plan is: at a time, in a part of the day, or beside a meal. */
export type When =
  | { at: number }
  | {
      part: LooseTime;
      /** Right after this minute, where it was told as what comes next. */
      after?: number;
    }
  | { by: Pick<ByAMeal, "says"> };

/**
 * What was picked by hand, which always wins over what the words say. A key
 * that is there with null is a choice too: no day yet, any time, no end.
 */
export type Picks = {
  kind?: Kind;
  day?: string | null;
  when?: When | null;
  length?: number | null;
  /** The day a stay ends. */
  until?: string | null;
  /** When they check out on that day, in minutes. */
  out?: number | null;
  place?: PickedPlace | null;
  /** The day the nights without a bed end, unless the words say another. */
  bareUntil?: string;
  /** What it was started as, unless the words say another. */
  meant?: Kind;
  /** Whether it is booked, where that was said or tapped. */
  status?: ActivityStatus;
};

/** Nights without a bed that a plan is started from. */
export type BareNights = {
  /** The day they end. */
  until: string;
  /** False while the line still has words that were typed for something else. */
  isMeant: boolean;
};

/**
 * What is picked for nights without a bed, before she picks anything else: a
 * stay until they end. Whether it is booked only she knows.
 */
export function inBareNights(
  { until, isMeant }: BareNights,
  picks: Picks,
): Picks {
  if (!isMeant) return { bareUntil: until, ...picks };
  return { bareUntil: until, ...picks, kind: picks.kind ?? "stay" };
}

/** The plan as it stands while it is being typed. */
export type Draft = {
  title: string;
  /** Null until there are words to tell it from, or it is picked. */
  kind: Kind | null;
  category: ActivityCategory;
  status: ActivityStatus;
  /** Null for an idea that has no day yet. */
  day: string | null;
  /** Null for any time. */
  when: When | null;
  /** In minutes, or null for a moment and for a plan with no end. */
  length: number | null;
  /** That was typed or picked, and is not only what is usual. */
  isLengthSaid: boolean;
  /** The day a stay ends. */
  until: string | null;
  /** When they check out then, in minutes, if that was said. */
  out: number | null;
  /** What a stay is saved with all the same, and nobody said. */
  open: ("until" | "booked")[];
  /** How it is reached, when the line says so. */
  travelMode: QuickActivity["travel_mode"];
  /** Where they are staying, or home, which have no address of their own. */
  goesTo: Activity["goes_to"];
  /** Where it is, picked or typed. */
  place: PickedPlace | null;
  /** A day the line names that is not on the trip: "Wednesday". */
  outside: string | null;
  /** No word and no tap said which day, so it is the one in view. */
  isDayOpen: boolean;
  /** What was said beside its name, which is kept as its notes. */
  note: string | null;
  /**
   * When a journey gets in, in minutes, while nobody said when it leaves. It
   * stands there in its day.
   */
  arrives: number | null;
};

/** When a meal is, to put one in a free stretch. */
const MEALS: [RegExp, number][] = [
  [/\bbreakfast\b/i, 8 * 60],
  [/\bbrunch\b/i, 10 * 60 + 30],
  [/\blunch\b/i, 12 * 60 + 30],
  [/\b(dinner|supper)\b/i, 19 * 60],
  [/\b(drinks?|cocktails?|bar)\b/i, 17 * 60],
  [/\bnightcap\b/i, 21 * 60],
];
const QUARTER = 15;

export const CHECKING_OUT = /\bcheck(ing)?[\s-]*out\b/i;

const KIND_OF: Partial<Record<ActivityCategory, Kind>> = {
  food: "meal",
  travel: "travel",
  lodging: "stay",
};
export const kindOf = (category: ActivityCategory): Kind =>
  KIND_OF[category] ?? "activity";

/** The plan's own category for a kind picked by hand. */
export function categoryFor(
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
    case "activity":
      // "Photos at the ranch" stays a photo plan; dinner made an activity
      // does not stay a meal.
      return ["activity", "photo", "downtime", "other"].includes(read)
        ? read
        : "activity";
    default:
      return read;
  }
}

/**
 * How long a plan like this usually is. Null for a moment, and for a journey:
 * when a train arrives is not for the app to make up.
 */
export function usualLength(
  plan: Pick<Draft, "title" | "category">,
): number | null {
  if (plan.category === "travel" || plan.category === "lodging") return null;
  if (isMoment({ ...plan, end_time: null })) return null;
  if (plan.category === "food") {
    return /\b(dinner|supper)\b/i.test(plan.title) ? 120 : 60;
  }
  return ["activity", "photo"].includes(plan.category) ? 120 : 60;
}

const roundUp = (minutes: number) => Math.ceil(minutes / QUARTER) * QUARTER;

/**
 * The plan as far as it is known: read from the words, then filled in with
 * what is usual. An hour is never made up: a plan with none is on its day, in
 * a part of it or at any time.
 */
export function readDraft(
  text: string,
  picks: Picks,
  around: Around,
  /** The free time it was started from, if it was. */
  from: Gap | null = null,
): Draft {
  const aside = setAside(text);
  const read = readLine(aside.line, around, picks.kind === "stay");
  const hour = read?.start_time ? toMinutes(read.start_time) : null;
  const inShort = read && shorten(read.title, read.category, hour);
  const name = read?.title ?? "";
  const says = inShort?.category ?? "activity";
  const picked =
    picks.kind ?? (kindOf(says) === "activity" ? picks.meant : undefined);
  const category = categoryFor(picked, says);
  const kind = picked ?? (read ? kindOf(category) : null);
  const day =
    picks.day !== undefined
      ? picks.day
      : (nightAfter(read?.day, hour, text, around.days) ??
        read?.day ??
        from?.day ??
        around.near);
  // A gap belongs to its own day: on another one it says nothing.
  const gap = from?.day === day ? from : null;

  const inGap = (): When | null => {
    if (!gap) return null;
    const usual = MEALS.find(([words]) => words.test(name))?.[1];
    const fits =
      usual !== undefined && usual >= gap.at && usual < (gap.until ?? 1440);
    return { at: fits ? usual : roundUp(gap.at) };
  };
  const said = (): When | null => {
    if (!read) return null;
    if (read.start_time) return { at: toMinutes(read.start_time) };
    if (read.meal) return { by: read.meal };
    const [, part = null] = name.match(PART_FIRST) ?? [];
    if (part) return { part: part.toLowerCase() as LooseTime };
    return read.part ? { part: read.part } : null;
  };
  const arrives = arrivesAt(aside.arrives);
  // "Lunch" alone in a gap at one o'clock is lunch at one, and getting ready
  // for dinner is not at dinner.
  const isByName = read?.byName && !["downtime", "travel"].includes(category);
  const [, readyFor] =
    name.match(
      /\b(?:ready|prepare|dressed) for (?:the |our )?(breakfast|lunch|dinner)\b/i,
    ) ?? [];
  const only =
    arrives !== null
      ? { part: partAt(arrives) }
      : readyFor && !read?.start_time
        ? { by: { says: `before ${readyFor.toLowerCase()}` } }
        : read?.byName
          ? (inGap() ?? (isByName ? said() : null))
          : (said() ?? inGap());
  const when =
    day === null ? null : picks.when !== undefined ? picks.when : only;

  const isTimed = when !== null && "at" in when;
  // "Hike 3 hours" is a hike once there is an hour it starts at.
  const long = isTimed ? read?.long : null;
  const nights = category === "lodging" ? read?.nights : null;
  const full = nights?.title ?? long?.title ?? name;
  const short = full === name ? inShort : shorten(full, category, hour);
  const title = short?.title ?? "";

  const typedLength = (): number | null => {
    if (long) return long.minutes;
    if (!read?.start_time || !read.end_time) return null;
    const length = toMinutes(read.end_time) - toMinutes(read.start_time);
    return length > 0 ? length : length + DAY_MINUTES;
  };
  const usualUntil = (at: number): number | null => {
    const usual = usualLength({ title, category });
    // Only as long as the gap it was started in has room for.
    const room =
      gap?.until && at >= gap.at && at < gap.until ? gap.until - at : null;
    if (usual === null || room === null || room < QUARTER) return usual;
    return Math.min(usual, room);
  };
  const isOver = isTimed && category !== "lodging";
  const saidLength = picks.length !== undefined ? picks.length : typedLength();
  const length = !isOver
    ? null
    : picks.length !== undefined
      ? picks.length
      : (saidLength ?? usualUntil(when.at));

  const stays = category === "lodging" && !CHECKING_OUT.test(title);
  const last = around.days.at(-1) ?? null;
  const usualEnd = (from: string): string | null => {
    if (nights) return addDays(from, nights.nights);
    const { bareUntil } = picks;
    return bareUntil && bareUntil > from ? bareUntil : last;
  };
  const until =
    !stays || day === null || last === null || (last <= day && !nights)
      ? null
      : picks.until !== undefined && (picks.until ?? last) > day
        ? picks.until
        : usualEnd(day);

  const address = read?.address ?? null;
  const typedPlace = address && {
    choice: { goes_to: null, location: address },
    says: address,
  };
  const at = picks.place ?? (typedPlace || null);
  // A stay is itself where they stay.
  const place = category === "lodging" && at?.choice.goes_to ? null : at;
  const saidToGo =
    picks.place === undefined
      ? (read?.goes_to ?? readPlace(title)?.goes_to ?? null)
      : null;
  const status =
    picks.status ??
    (short?.isReserved ? "booked" : (read?.status ?? "planned"));
  const isBookedSaid =
    picks.status !== undefined || short?.isReserved !== undefined;
  const isUntilOpen =
    until !== null &&
    day !== null &&
    !nights &&
    picks.until === undefined &&
    until !== picks.bareUntil &&
    around.days.filter((one) => one > day).length > 1;
  const isBookedOpen = stays && !isBookedSaid && status === "planned";

  return {
    title,
    kind,
    category,
    status: day === null ? "idea" : status,
    day,
    when,
    length,
    isLengthSaid: isOver && saidLength !== null,
    until,
    out: until === null ? null : (picks.out ?? null),
    open: [
      ...(isUntilOpen ? (["until"] as const) : []),
      ...(isBookedOpen ? (["booked"] as const) : []),
    ],
    travelMode: read?.travel_mode ?? null,
    goesTo: category === "lodging" ? null : (place?.choice.goes_to ?? saidToGo),
    place,
    outside: picks.day === undefined ? (read?.outside ?? null) : null,
    isDayOpen: picks.day === undefined && !read?.day && !from?.day,
    note: notesOf([...aside.asides, ...(short?.asides ?? [])]),
    arrives,
  };
}

/** "Friday night fireworks at midnight": by the clock that is Saturday. */
export function nightAfter(
  day: string | null | undefined,
  hour: number | null,
  text: string,
  days: string[],
): string | null {
  if (!day || hour === null || hour >= DAWN || !NIGHT.test(text)) return null;
  const next = addDays(day, 1);
  return days.includes(next) ? next : null;
}
const DAWN = 5 * 60;
const NIGHT = /\b(?:night|tonight|midnight)\b/i;

/** "Afternoon tea" is a name, and says when all the same. */
const PART_FIRST = /^(morning|afternoon|evening)\s/i;

/** "4:10 PM" in minutes. A bare 2 is the afternoon, as anywhere else. */
function arrivesAt(clock: string | null): number | null {
  const read = clock ? parseQuickActivity(`Ride at ${clock}`) : null;
  return read?.start_time ? toMinutes(read.start_time) : null;
}
export const partAt = (minutes: number): LooseTime =>
  minutes < 12 * 60 ? "morning" : minutes < 17.5 * 60 ? "afternoon" : "evening";

/** A name for a plan that was given a kind and no words yet. */
export const KIND_NAMES: Record<Kind, string> = {
  meal: "Meal",
  activity: "Activity",
  travel: "Travel",
  stay: "Stay",
};

/** What the draft is called where it stands in the day. */
export function draftName(draft: Pick<Draft, "title" | "kind">): string {
  return draft.title || (draft.kind ? KIND_NAMES[draft.kind] : "New plan");
}

/** "1 hour", "1 hr 30 min", "45 min". */
export function lengthWords(minutes: number): string {
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (rest) return `${hours} hr ${rest} min`;
  return hours === 1 ? "1 hour" : `${hours} hours`;
}
