import type { ItineraryDay } from "@/features/itinerary/days";
import { stayName } from "@/features/itinerary/days";
import { isTimeIn } from "@/features/itinerary/kinds";
import { slotFor } from "@/features/outfits/garments";
import type { WornPiece } from "@/features/outfits/outfit-figure";
import type { OutfitView } from "@/features/outfits/queries";
import type { Activity, Person } from "@/lib/database.types";
import { daysBetween } from "@/lib/dates";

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

/** What she can be seen in: an outfit, and how far along its packing is. */
export type Look = {
  name: string;
  /** Where she is dressed in it. */
  href: string;
  pieces: WornPiece[];
  styling: string | null;
  packed: number;
};

/** What she stands in before any outfit is chosen. */
export const BASE_CLOTHES: WornPiece[] = [
  { id: "base-top", name: "White t-shirt", slot: "top" },
  { id: "base-bottom", name: "Light grey leggings", slot: "bottom" },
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
 * the day's own page and in the plan. A plan that was called off is left out.
 */
export function stopsOf(
  days: ItineraryDay[],
  outfits: Pick<OutfitView, "id" | "person_id" | "plans">[],
  who: Person | null,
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
    const stops: Stop[] = activities
      .filter((plan) => plan.status !== "skipped" && !isTimeIn(plan))
      .map((plan) => ({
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
      // Before the first plan that is later. Without a time it comes first,
      // since a stay is left in the morning.
      const place = stops.findIndex(
        (stop) => !out.time || !stop.time || stop.time > out.time,
      );
      stops.splice(place === -1 ? stops.length : place, 0, out);
    }
    return { day, stops };
  });
}

/** A stay's name, or its address when all it is called is "Check in". */
function leftBehind({ title, location }: Activity): string {
  const name = stayName(title);
  return name === title && /^check/i.test(title)
    ? (location ?? "the stay")
    : name;
}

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
        pieces: outfit.pieces.map((piece) => ({
          id: piece.id,
          name: piece.name,
          slot: slotFor(piece),
          look: piece.look,
        })),
        styling: outfit.styling,
        packed: outfit.pieces.filter((piece) => piece.packed).length,
      },
    ]),
  );
}

/**
 * What she has on at a stop: the outfit chosen for it, or the one she put on
 * last, or before the first of all the one she will put on first.
 */
export function wearingAt(stops: Stop[], id: string): string | null {
  const place = stops.findIndex((stop) => stop.id === id);
  const before = stops.slice(0, place + 1).findLast((stop) => stop.outfit);
  return (
    (before ?? stops.slice(place + 1).find((stop) => stop.outfit))?.outfit ??
    null
  );
}

/**
 * How many pieces to show as still to pack. Nothing while an outfit has not
 * been started on and the day is far off: a board full of red a week ahead
 * helps nobody.
 */
export function leftToPack(
  look: Look | undefined,
  daysAway: number | null,
): number {
  if (!look) return 0;
  const left = look.pieces.length - look.packed;
  const soon = daysAway !== null && daysAway <= 2;
  return look.packed > 0 || soon ? left : 0;
}

/** "7:30", the way a card has room for. */
export function clock(time: string): string {
  return `${Number(time.slice(0, 2)) % 12 || 12}:${time.slice(3, 5)}`;
}

/**
 * From when to when, as a card says it. A stay ends on another day, where it
 * has a card of its own.
 */
export function hoursOf({ time, checkOut, plan }: Stop): string | undefined {
  if (!time) return undefined;
  const end = checkOut || plan.category === "lodging" ? null : plan.end_time;
  return end && end !== time ? `${clock(time)} to ${clock(end)}` : clock(time);
}

/** The clock of whoever is looking. */
export type Now = { today: string; minutes: number };

export const minutesOf = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5));

/** Whether a stop is behind her, by the clock of whoever is looking. */
export function isOver(stop: Stop, now: Now | null): boolean {
  if (stop.plan.status === "done" && !stop.checkOut) return true;
  if (!now) return false;
  if (stop.day !== now.today) return stop.day < now.today;
  if (!stop.time) return false;
  // A stay's end is another day's stop. A plan with no end is given an hour.
  const lasts = stop.checkOut || stop.plan.category === "lodging";
  const end =
    !lasts && stop.plan.end_time
      ? minutesOf(stop.plan.end_time)
      : minutesOf(stop.time) + (lasts ? 0 : 60);
  // One that runs past midnight is not over before then.
  if (end < minutesOf(stop.time)) return false;
  return end <= now.minutes;
}

/**
 * The stop she is at or on her way to, while the trip is on: the first one
 * today that is not over, or the last one of the day.
 */
export function stopNow(stops: Stop[], now: Now | null): Stop | null {
  if (!now) return null;
  const today = stops.filter((stop) => stop.day === now.today);
  return (
    today.find((stop) => stop.time && !isOver(stop, now)) ??
    today[today.length - 1] ??
    null
  );
}

/**
 * The stop to leave for next: the first with a time that has not begun, today
 * or, in the evening, tomorrow. Further ahead nobody watches the clock.
 */
export function nextStop(stops: Stop[], now: Now | null): Stop | null {
  if (!now) return null;
  return (
    stops.find(({ day, time, plan }) => {
      if (!time || plan.status === "idea") return false;
      const ahead = daysBetween(now.today, day);
      return ahead === 1 || (ahead === 0 && minutesOf(time) > now.minutes);
    }) ?? null
  );
}
