import type { LeavingTick, PackingItem } from "@/lib/database.types";
import type { Leaving } from "./leavings";
import { goesLast, PLACE_KEYS, type Place, placeOf } from "./places";

/** Where a thing stands on a day of leaving. */
export const ANSWERS = [
  /** Back in a bag. */
  "in",
  /** Not in yet. */
  "out",
  /** Finished, so there is nothing to bring. */
  "used_up",
  /** Left behind on purpose. */
  "left",
  /** Worn on the way home. */
  "worn",
] as const;
export type Answer = (typeof ANSWERS)[number];

/** Whether a thing will not be packed again: used up, or left on purpose. */
export const isGone = (answer: Answer) =>
  answer === "used_up" || answer === "left";

/** What the ticks are made of, as much of it as the check needs. */
export type Tick = Pick<LeavingTick, "leave_on" | "place" | "item_id">;

/** The leaving being checked: its day, and which kind it is. */
export type LeavingDay = Pick<Leaving, "day" | "kind">;

/**
 * Where a thing stands. Leaving home reads the tick for the way there and
 * going home the one for the way back, the same ones Packing shows. A move in
 * between has ticks of its own for that day, so it changes neither.
 */
export function answerOf(
  item: PackingItem,
  { day, kind }: LeavingDay,
  ticks: Tick[],
): Answer {
  if (kind === "start") {
    // Left at home on purpose, which is also why it won't be looked for later.
    return item.packed ? "in" : item.home === "left" ? "left" : "out";
  }
  if (item.home === "used_up" || item.home === "left") return item.home;
  if (kind === "home") {
    return item.home === null ? "out" : item.home === "worn" ? "worn" : "in";
  }
  return ticks.some((tick) => tick.leave_on === day && tick.item_id === item.id)
    ? "in"
    : "out";
}

/** A thing on the check. */
export type CheckedThing = {
  item: PackingItem;
  answer: Answer;
  /** Stays out until the morning: a toothbrush, a charger. */
  last: boolean;
};

const isOut = (thing: CheckedThing) => thing.answer === "out";

export type CheckedPlace = {
  place: Place;
  things: CheckedThing[];
  /** Looked at, and nothing of theirs still there. */
  clear: boolean;
};

export type LeavingCheck = {
  /** All six places, in the order of a walk through the room. */
  places: CheckedPlace[];
  /** Got on the trip: souvenirs and gifts, which could be anywhere. */
  fromTrip: CheckedThing[];
  /** What someone puts on to leave, which is never asked for. */
  wearing: CheckedThing[];
  /** Still out, and can go in the bag the evening before. */
  tonight: CheckedThing[];
  /** Still out, and stays out until the morning. */
  morning: CheckedThing[];
  /** Nothing left to look at or put in. */
  done: boolean;
};

/**
 * What is on the trip to be packed again. A thing that was never ticked on
 * the way there may not have come, so it is not looked for, unless nobody
 * used the ticks at all. What was added since, and what was got on the way,
 * is there for certain. On the day they left, "since" is after the last tick:
 * until then they were still packing.
 */
export function cameAlong(
  items: PackingItem[],
  tripStart: string,
): PackingItem[] {
  const ticked = items.filter((item) => item.packed && !item.home_only);
  if (ticked.length === 0) return items;
  const isBy = (time: string) => time.slice(0, 10) <= tripStart;
  const lastTick = Math.max(
    ...ticked.map(({ packed_at }) =>
      packed_at && isBy(packed_at) ? Date.parse(packed_at) : 0,
    ),
  );
  const isSince = ({ created_at }: PackingItem) =>
    !isBy(created_at) ||
    (created_at.slice(0, 10) === tripStart &&
      Date.parse(created_at) > lastTick);
  return items.filter((item) => item.packed || item.home_only || isSince(item));
}

/** The check for one leaving, from what is saved. */
export function checkLeaving({
  leaving,
  tripStart,
  items,
  ticks,
  worn,
}: {
  leaving: LeavingDay;
  tripStart: string;
  items: PackingItem[];
  /** The trip's ticks, of any day. */
  ticks: Tick[];
  /** The things in the look for that day, by id. */
  worn: ReadonlySet<string>;
}): LeavingCheck {
  const { day, kind } = leaving;
  const looked = new Set(
    ticks.filter((tick) => tick.leave_on === day).map((tick) => tick.place),
  );
  const listed =
    kind === "start"
      ? items.filter((item) => !item.home_only)
      : cameAlong(items, tripStart);
  const all = listed.map((item) => ({
    item,
    answer: answerOf(item, leaving, ticks),
    last: goesLast(item),
  }));

  const wearing = all.filter(
    ({ item, answer }) => worn.has(item.id) && !isGone(answer),
  );
  const things = all.filter(({ item }) => !worn.has(item.id));
  const fromTrip = things.filter(({ item }) => item.home_only);

  const places = PLACE_KEYS.map((place) => {
    const here = things.filter(
      ({ item }) => !item.home_only && placeOf(item) === place,
    );
    return {
      place,
      things: here,
      // At home only the bag matters. A room is looked through even where
      // nothing is listed: what gets left is what nobody listed.
      clear: !here.some(isOut) && (kind === "start" || looked.has(place)),
    };
  });

  const out = things.filter(isOut);
  return {
    places,
    fromTrip,
    wearing,
    tonight: out.filter((thing) => !thing.last),
    morning: out.filter((thing) => thing.last),
    done:
      // An empty list at home is not a packed bag.
      (kind !== "start" || all.length > 0) &&
      places.every((place) => place.clear) &&
      !fromTrip.some(isOut),
  };
}
