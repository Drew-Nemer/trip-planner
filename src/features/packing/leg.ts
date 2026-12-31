import type { PackingItem, Trip } from "@/lib/database.types";
import { addDays } from "@/lib/dates";

/**
 * A trip is packed twice: for the way out, and again to go home. Each has its
 * own ticks, so the second never clears the first. Which one the household is
 * on is kept on the trip, so everyone sees the same list.
 */
export const LEGS = ["out", "home"] as const;
export type Leg = (typeof LEGS)[number];

export function legOf(trip: Pick<Trip, "repacking_since">): Leg {
  return trip.repacking_since ? "home" : "out";
}

/** As much of a thing as it takes to say if it is on a leg's list. */
type Ticked = Pick<PackingItem, "packed"> &
  Partial<Pick<PackingItem, "home" | "home_only">>;

/** Every thing that ever was on this leg's list, with its tick for that leg. */
function everOn<Item extends Ticked>(items: Item[], leg: Leg): Item[] {
  if (leg === "out") return items.filter((item) => !item.home_only);
  return items.map((item) => ({ ...item, packed: Boolean(item.home) }));
}

/**
 * Whether a thing still has to be packed: it isn't in, and nobody has it on
 * when they leave. Every count and mark of what is left asks this.
 */
export const isToPack = ({
  packed,
  wearing,
}: Pick<PackingItem, "packed" | "wearing">): boolean => !packed && !wearing;

/**
 * Whether nobody has to pack a thing any more: left at home on purpose, and on
 * the way back also used up or left behind.
 */
const isDropped = ({ packed, home }: Ticked, leg: Leg) =>
  leg === "out"
    ? !packed && home === "left"
    : home === "left" || home === "used_up";

/**
 * What is on the list for this leg, with `packed` saying whether each thing is
 * in for it, so the counts, filters and rows need not know there are two sets
 * of ticks. What was got on the trip is only on the list for going home, and
 * what is not coming is on neither: see `notComing`.
 */
export function forLeg<Item extends Ticked>(items: Item[], leg: Leg): Item[] {
  return everOn(items, leg).filter((item) => !isDropped(item, leg));
}

/** What was on this leg's list and is not coming after all. */
export function notComing<Item extends Ticked>(items: Item[], leg: Leg) {
  return everOn(items, leg)
    .filter((item) => isDropped(item, leg))
    .map((item) => ({ ...item, packed: false }));
}

/**
 * What to save when a thing is ticked, or unticked, for a leg. Both leave
 * their time: a tick made on a phone without signal comes in later, and only
 * counts if the thing wasn't ticked or unticked since.
 */
export function tickFor(
  leg: Leg,
  packed: boolean,
  at = new Date().toISOString(),
) {
  return leg === "home"
    ? { home: packed ? ("packed" as const) : null, home_at: at }
    : { packed, packed_at: at };
}

/**
 * What a thing got on the trip starts with. It was never left at home, so
 * wherever a look or a day asks about the way there, it counts as packed.
 */
export function gotOnTrip() {
  return { ...tickFor("out", true), home_only: true };
}

/**
 * True for a thing on the going home list that was on the list for the way
 * out and never ticked, so it may not have come at all.
 */
export function mayBeAtHome(
  item: Pick<PackingItem, "packed" | "created_at">,
  trip: Pick<Trip, "repacking_since">,
): boolean {
  return (
    trip.repacking_since !== null &&
    !item.packed &&
    Date.parse(item.created_at) < Date.parse(trip.repacking_since)
  );
}

/** What says where a thing is, and all that undoing a move has to send. */
export type Place = Pick<PackingItem, "bag_id" | "bag" | "pocket" | "packed">;
export const placeOf = ({ id, bag_id, bag, pocket, packed }: PackingItem) => ({
  id,
  bag_id,
  bag,
  pocket,
  packed,
});

/** What is saved of things that are not coming, to say so again. */
export const droppedOf = (things: Pick<PackingItem, "id" | "home">[]) =>
  things.flatMap(({ id, home }) =>
    home === "left" || home === "used_up" ? [{ id, home }] : [],
  );

/**
 * From the day before the trip ends, packing means packing to go home. On a
 * short trip that is not before its second day: on the first one, the things
 * for the way there may still be waiting.
 */
export function isTimeToPackHome(
  { starts, ends }: { starts: string; ends: string },
  today: string,
): boolean {
  return today > starts && today >= addDays(ends, -1) && today <= ends;
}
