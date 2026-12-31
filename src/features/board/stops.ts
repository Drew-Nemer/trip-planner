import type { ItineraryDay } from "@/features/itinerary/days";
import { standsAt, stayName } from "@/features/itinerary/days";
import { goesHome } from "@/features/itinerary/fits";
import { isReturn, isTimeIn } from "@/features/itinerary/kinds";
import { isPlanOver } from "@/features/itinerary/over";
import { isLongHaul } from "@/features/itinerary/trip-problems";
import type { Where } from "@/features/now/where";
import { shownChoice } from "@/features/outfits/choices";
import { slotFor } from "@/features/outfits/garments";
import type { WornPiece } from "@/features/outfits/outfit-figure";
import type { OutfitView } from "@/features/outfits/queries";
import { isToPack } from "@/features/packing/leg";
import type { Activity, PackingItem, Person } from "@/lib/database.types";

/** One card on the path: a plan, or the end of a stay. */
export type Stop = {
  id: string;
  day: string;
  name: string;
  /** "19:30:00", as it is saved. */
  time: string | null;
  plan: Activity;
  checkOut: boolean;
  /** The outfit chosen for this plan, for the person on the path. */
  outfit: string | null;
};

/** A piece of an outfit, with its packing tick for the way out. */
export type ToPack = WornPiece &
  Pick<PackingItem, "packed" | "packed_at" | "wearing">;

/** What she can be seen in: an outfit, and how far along its packing is. */
export type Look = {
  name: string;
  /** Where she is dressed in it. */
  href: string;
  /** What she has on. */
  pieces: WornPiece[];
  styling: string | null;
  /** All that has to come along, the pieces of its other choices too. */
  bag: ToPack[];
};

/** What she stands in before any outfit is chosen. */
export const BASE_CLOTHES: WornPiece[] = [
  { id: "base-top", name: "White t-shirt", slot: "top" },
  { id: "base-bottom", name: "Blue jeans", slot: "bottom" },
  { id: "base-shoes", name: "White sneakers", slot: "shoes" },
];

/**
 * Whose trip the path shows: the person asked for, or else the first one who
 * has an outfit, since the figure is there to wear them.
 */
export function whoWalks(
  people: Person[],
  outfits: Pick<OutfitView, "person_id">[],
  asked?: string,
): Person | null {
  return (
    people.find((person) => person.id === asked) ??
    people.find((person) =>
      outfits.some((outfit) => outfit.person_id === person.id),
    ) ??
    people[0] ??
    null
  );
}

/**
 * The stops of each day in time order. What happens wherever she already is,
 * such as waking up and getting ready, is not a place on a path: those are on
 * the day's own page and in the plan. A plan that was skipped keeps its place.
 */
export function stopsOf(
  days: ItineraryDay[],
  outfits: Pick<OutfitView, "id" | "person_id" | "plans">[],
  who: Person | null,
  /** The map also shows a time in with a place of its own: the hairdresser. */
  isPlace: (plan: Activity) => boolean = (plan) => !isTimeIn(plan),
): { day: string; stops: Stop[] }[] {
  const chosen = new Map<string, string>();
  for (const outfit of outfits) {
    // An outfit for nobody in particular counts as hers.
    if (outfit.person_id && who && outfit.person_id !== who.id) continue;
    for (const plan of outfit.plans) {
      if (!chosen.has(plan.id)) chosen.set(plan.id, outfit.id);
    }
  }
  return days.map(({ day, activities, checkingOut }) => {
    const stops: Stop[] = activities.filter(isPlace).map((plan) => ({
      id: plan.id,
      day,
      name: plan.title,
      time: plan.start_time,
      plan,
      checkOut: false,
      outfit: chosen.get(plan.id) ?? null,
    }));
    for (const stay of checkingOut) {
      const out: Stop = {
        id: `out-${stay.id}`,
        day,
        name: `Check out of ${leftBehind(stay)}`,
        time: stay.end_time,
        plan: stay,
        checkOut: true,
        outfit: null,
      };
      // Before the first plan that is later, and before the journey they leave
      // on. Without a time it comes first, since a stay is left in the morning.
      const place = stops.findIndex((stop) => {
        const at = stop.checkOut
          ? stop.time
            ? minutesOf(stop.time)
            : null
          : standsAt(stop.plan);
        if (!out.time || at === null) return true;
        const leaves = minutesOf(out.time);
        return (
          at > leaves ||
          // One for "the morning" has no real time to go first with.
          (at === leaves && !stop.time) ||
          (!stop.checkOut && leavesOn(stop.plan, activities, out.time))
        );
      });
      stops.splice(place === -1 ? stops.length : place, 0, out);
    }
    return { day, stops };
  });
}

const isBack = (plan: Activity) => isReturn(plan) && plan.goes_to !== "home";

/**
 * Whether a journey that starts by the check-out hour is the one they leave
 * on: at that hour, still under way then, going home, or a train with no way
 * back. After a ride to breakfast they come back to check out.
 */
function leavesOn(plan: Activity, onDay: Activity[], checkOut: string) {
  const { start_time: start, end_time: end } = plan;
  if (plan.category !== "travel" || !start || isBack(plan)) return false;
  if (plan.status === "idea" || plan.status === "skipped") return false;
  if (start === checkOut || plan.goes_to === "home" || goesHome(plan)) {
    return true;
  }
  if (end && (end > checkOut || end < start)) return true;
  const comesBack = onDay.some(
    (other) =>
      isBack(other) &&
      other.start_time &&
      other.start_time > start &&
      other.start_time <= checkOut,
  );
  return isLongHaul(plan) && !comesBack;
}

/** A stay's name, or its address when all it is called is "Check in". */
export function leftBehind({
  title,
  location,
}: Pick<Activity, "title" | "location">): string {
  const name = stayName(title);
  return name === title && /^check/i.test(title)
    ? (location ?? "the stay")
    : name;
}

export const wornPiece = (piece: PackingItem): WornPiece => ({
  id: piece.id,
  name: piece.name,
  slot: slotFor(piece),
  look: piece.look,
});

export function looksOf(
  outfits: OutfitView[],
  hrefOf: (outfitId: string) => string,
): Record<string, Look> {
  return Object.fromEntries(
    outfits.map((outfit) => [
      outfit.id,
      {
        name: outfit.name,
        href: hrefOf(outfit.id),
        pieces: outfit.looks[shownChoice(outfit) - 1].map(wornPiece),
        styling: outfit.styling,
        bag: outfit.pieces.map((piece) => ({
          ...wornPiece(piece),
          packed: piece.packed,
          packed_at: piece.packed_at,
          wearing: piece.wearing,
        })),
      },
    ]),
  );
}

/** Packing starts to matter this many days before leaving. */
export const PACK_WITHIN = 7;

/**
 * How many pieces to show as still to pack. Nothing until the last week
 * before leaving: a board full of red a month ahead helps nobody.
 */
export function leftToPack(
  look: Pick<Look, "bag"> | undefined,
  /** Days until leaving, or until the day the look is for. */
  daysAway: number | null,
): number {
  if (!look || daysAway === null || daysAway > PACK_WITHIN) return 0;
  return look.bag.filter(isToPack).length;
}

/** The clock of whoever is looking. */
export type Now = { today: string; minutes: number };

export const minutesOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Whether a stop is behind her. A stay is reached at check-in and left at check-out. */
export function isOver(
  { plan, day, time }: Stop,
  /** The trip's plans, or at least the ones of the same day. */
  plans: Activity[],
  now: Now | null,
): boolean {
  if (plan.category !== "lodging") return isPlanOver(plan, plans, now);
  if (!now) return false;
  if (day !== now.today) return day < now.today;
  return time !== null && minutesOf(time) <= now.minutes;
}

/**
 * The stop she is at, or else today's next one, by the one rule for where
 * someone is in their day. With nothing left to go to she stays at the last.
 */
export function stopNow(
  stops: Stop[],
  where: Where | null,
  now: Now | null,
): Stop | null {
  if (!where || !now) return null;
  const { step, on, next, loose } = where;
  // On her way to dinner she has left lunch. On a train she is on the train.
  const isRiding = on.some(({ plan }) => plan.category === "travel");
  const isLeaving = LEAVING.has(step) && !isRiding;
  const at = isLeaving ? undefined : (on[0] ?? loose.on[0])?.plan.id;
  const today = stops.filter(
    ({ day, plan }) => day === now.today && plan.status !== "skipped",
  );
  return (
    stopFor(stops, at) ??
    stopFor(today, loose.next?.id) ??
    stopFor(today, next?.plan.id, next?.isCheckOut) ??
    today.at(-1) ??
    null
  );
}

const LEAVING = new Set<Where["step"]>(["get-ready", "leave", "on-the-way"]);

/** A plan's stop: where it begins, or for a stay's last morning, its end. */
export function stopFor(
  stops: Stop[],
  planId: string | undefined,
  isCheckOut = false,
): Stop | null {
  return (
    stops.find(
      ({ plan, checkOut }) => plan.id === planId && checkOut === isCheckOut,
    ) ?? null
  );
}
