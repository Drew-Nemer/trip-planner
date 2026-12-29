import type { PackingItem } from "@/lib/database.types";
import {
  type Answer,
  answerOf,
  isGone,
  type LeavingCheck,
  type LeavingDay,
  type Tick,
} from "./check";
import type { Place } from "./places";

/** What the check is worked out from, as saved or as about to be saved. */
export type LeavingState = {
  items: PackingItem[];
  ticks: Tick[];
  /** The household has started packing to go home. */
  packingHome: boolean;
};

/**
 * One tap, as it is saved. Everything a tap does is in here, so it can be
 * shown before it is saved and taken back in one go.
 */
export type LeavingChange = {
  /** Places that were looked at. */
  looked?: Place[];
  /** Places to look at again. */
  again?: Place[];
  answers?: { id: string; as: Answer }[];
  /** Starts packing to go home, or goes back to before that. */
  packingHome?: boolean;
};

const putIn = (things: { item: PackingItem; answer: Answer }[]) =>
  things
    .filter(({ answer }) => answer === "out")
    .map(({ item }) => ({ id: item.id, as: "in" as Answer }));

/**
 * What someone has on is packed once they walk out in it. Nobody is asked
 * about it, so it is ticked along with the last thing that is.
 */
function wornOut(check: LeavingCheck, { kind }: LeavingDay) {
  if (kind === "move") return [];
  return putIn(check.wearing).map(({ id }) => ({
    id,
    as: (kind === "home" ? "worn" : "in") as Answer,
  }));
}

/** Tapping a place: looked at, and what is likely there is in the bag. */
export function clearPlace(
  check: LeavingCheck,
  place: Place,
  leaving: LeavingDay,
): LeavingChange {
  const here = check.places.find((one) => one.place === place);
  const rest = check.places.filter((one) => one.place !== place);
  const last =
    rest.every((one) => one.clear) &&
    !check.fromTrip.some(({ answer }) => answer === "out");
  return {
    looked: leaving.kind === "start" ? [] : [place],
    answers: [
      ...putIn(here?.things ?? []),
      ...(last ? wornOut(check, leaving) : []),
    ],
  };
}

/** The one button for all of it. */
export function everythingIn(
  check: LeavingCheck,
  leaving: LeavingDay,
): LeavingChange {
  return {
    looked:
      leaving.kind === "start"
        ? []
        : check.places.filter((one) => !one.clear).map(({ place }) => place),
    answers: [
      ...putIn(check.places.flatMap(({ things }) => things)),
      ...putIn(check.fromTrip),
      ...wornOut(check, leaving),
    ],
  };
}

/** Packing some things the evening before, with the places still to look at. */
export const packThese = (
  things: { item: PackingItem; answer: Answer }[],
): LeavingChange => ({ answers: putIn(things) });

/**
 * Going home has its own list in Packing. The first thing put in for it
 * starts that list, as the button in Packing does.
 */
export function startsGoingHome(
  change: LeavingChange,
  { kind }: LeavingDay,
  state: LeavingState,
): LeavingChange {
  return kind === "home" && !state.packingHome && change.answers?.length
    ? { ...change, packingHome: true }
    : change;
}

/** What each answer is on the list for going home. */
export const HOME_ANSWERS: Record<Answer, PackingItem["home"]> = {
  in: "packed",
  out: null,
  used_up: "used_up",
  left: "left",
  worn: "worn",
};

/** A thing once its answer is saved on it. */
function answered(
  item: PackingItem,
  as: Answer,
  { kind }: LeavingDay,
): PackingItem {
  if (kind === "start") return { ...item, packed: as === "in" };
  // On a move, "in" is a tick for the day and not for the thing. Only a
  // thing that is gone says so itself, since it will not go home either.
  if (kind === "move" && !isGone(as)) {
    const wasGone = item.home === "used_up" || item.home === "left";
    return wasGone ? { ...item, home: null } : item;
  }
  return { ...item, home: HOME_ANSWERS[as] };
}

/** The state once a change is saved. */
export function applied(
  state: LeavingState,
  leaving: LeavingDay,
  { looked = [], again = [], answers = [], packingHome }: LeavingChange,
): LeavingState {
  const { day, kind } = leaving;
  const said = new Map(answers.map(({ id, as }) => [id, as]));
  const items = state.items.map((item) => {
    const as = said.get(item.id);
    return as ? answered(item, as, leaving) : item;
  });
  const kept = state.ticks.filter(
    (tick) =>
      tick.leave_on !== day ||
      !(
        (tick.place !== null &&
          [...looked, ...again].includes(tick.place as Place)) ||
        (tick.item_id !== null && said.has(tick.item_id))
      ),
  );
  return {
    items,
    ticks: [
      ...kept,
      ...looked.map((place) => ({ leave_on: day, place, item_id: null })),
      ...(kind === "move"
        ? answers
            .filter(({ as }) => as === "in")
            .map(({ id }) => ({ leave_on: day, place: null, item_id: id }))
        : []),
    ],
    packingHome: packingHome ?? state.packingHome,
  };
}

/** The change that puts everything back the way it is in `state`. */
export function undoing(
  state: LeavingState,
  leaving: LeavingDay,
  change: LeavingChange,
): LeavingChange {
  const wasLooked = (place: Place) =>
    state.ticks.some(
      (tick) => tick.leave_on === leaving.day && tick.place === place,
    );
  const byId = new Map(state.items.map((item) => [item.id, item]));
  return {
    looked: change.again?.filter(wasLooked),
    again: change.looked?.filter((place) => !wasLooked(place)),
    answers: change.answers?.flatMap(({ id }) => {
      const item = byId.get(id);
      return item ? [{ id, as: answerOf(item, leaving, state.ticks) }] : [];
    }),
    packingHome:
      change.packingHome === undefined ? undefined : state.packingHome,
  };
}
