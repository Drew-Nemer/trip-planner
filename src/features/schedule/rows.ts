import type { CalendarDay, CalendarPlan, CalendarStand } from "./calendar-plan";
import { apart, timed } from "./placing";

/**
 * Where everything stands in the row of one day, in pixels from the left:
 * morning on the left, night on the right. On a phone a plan is its building
 * on the road. On a computer it is a bar as long as the plan lasts.
 */
export type RowScale = {
  /** How wide the row is. */
  width: number;
  /** Bars with names, instead of only buildings. */
  isWide: boolean;
};

/** Where 8 in the morning is, and how long an hour, as shares of the row. */
const HOURS = {
  phone: { eight: 0.159, hour: 0.0441 },
  wide: { eight: 0.2233, hour: 0.0438 },
};

export function xAt(minutes: number, { width, isWide }: RowScale): number {
  const { eight, hour } = isWide ? HOURS.wide : HOURS.phone;
  return width * (eight + hour * (minutes / 60 - 8));
}

/** The hours named over the rows. */
export const ROW_HOURS = {
  phone: [
    { at: 8 * 60, label: "8 AM" },
    { at: 12 * 60, label: "noon" },
    { at: 16 * 60, label: "4" },
    { at: 20 * 60, label: "8" },
  ],
  wide: [
    { at: 6 * 60, label: "6 AM" },
    { at: 9 * 60, label: "9" },
    { at: 12 * 60, label: "noon" },
    { at: 15 * 60, label: "3" },
    { at: 18 * 60, label: "6" },
    { at: 21 * 60, label: "9 PM" },
  ],
};

const SIZES = {
  phone: { building: 31, ride: 40, figure: 19, day: 54, night: 50 },
  wide: { building: 38, ride: 38, figure: 20, day: 98, night: 178 },
};
/** More people than this in one spot would hide the plans. */
const MOST_FIGURES = 2;
/** A plan with neither an hour nor a part of the day stands here. */
const SOMETIME = 13 * 60;
/** The room between two bars, and about how wide a letter in them is. */
const GAP = 4;
const LETTER = 7.4;

type Item = {
  key: string;
  /** Null for a look worn without a plan. */
  plan: CalendarPlan | null;
  stand: CalendarStand | null;
  /** How many stand on its left: in new looks, or as an outline. */
  figures: number;
  /** Where she stands, or where it begins without her. */
  left: number;
  /** Where the building or the bar itself begins, and how wide it is. */
  at: number;
  width: number;
  /** There is room for its name in its bar, and not only for its picture. */
  isNamed: boolean;
  /** The upper or the lower of two thin bars, or null for a whole one. */
  half: 0 | 1 | null;
};
export type RowItem = Item;

export type PlacedRow = {
  items: RowItem[];
  /** Plans that found no room above and below two others. */
  folded: { left: number; plans: CalendarPlan[] } | null;
};

/** What is said first where there is no room for all: the booked and dressed. */
const weightOf = ({ status, worn, isBare }: CalendarPlan) =>
  Number(status === "booked" || status === "done") * 2 +
  Number(worn.length > 0 || isBare) -
  Number(status === "idea");

/** What stands in a row: not a check-in, which is the house at its end. */
export const isInRow = (plan: CalendarPlan) => !plan.isMoment && !plan.isStay;

const figuresOf = ({ changes, isBare }: CalendarPlan) =>
  Math.min(changes.length + Number(isBare), MOST_FIGURES);

type Wish = Omit<Item, "left" | "at" | "width" | "isNamed"> & {
  /** Where the building or the bar would like to begin, and how wide. */
  start: number;
  wide: number;
  /** The least it can do with: its name too, or on a full day its picture. */
  least: number;
  picture: number;
  /** What stays named the longest on a full day. */
  weight: number;
};

const roomOf = ({ figures, least }: Wish, size: number) =>
  figures * size + least;

/** On a full day the plans that matter least go by their picture alone. */
function withRoom(wishes: Wish[], room: number, size: number): Wish[] {
  let over = wishes.reduce((sum, wish) => sum + roomOf(wish, size), 0) - room;
  const small = new Set<Wish>();
  for (const wish of [...wishes].sort((a, b) => a.weight - b.weight)) {
    if (over <= 0) break;
    if (wish.least <= wish.picture) continue;
    small.add(wish);
    over -= wish.least - wish.picture;
  }
  return wishes.map((wish) =>
    small.has(wish) ? { ...wish, least: wish.picture } : wish,
  );
}

/** Sets things side by side between two edges, as near their hour as can be. */
function setOut(wishes: Wish[], first: number, last: number, size: number) {
  const lefts = apart(
    wishes.map((wish) => ({
      top: Math.max(wish.start - wish.figures * size, first) - first,
      needs: roomOf(wish, size),
      weight: 1,
    })),
    0,
  ).map((left) => left + first);
  // What ran past the end moves everything before it back a little.
  let end = last;
  for (let index = lefts.length - 1; index >= 0; index--) {
    lefts[index] = Math.min(lefts[index], end - roomOf(wishes[index], size));
    end = lefts[index];
  }
  // More than fits at all: closer together, over the whole row.
  if (lefts.length > 1 && lefts[0] < first) {
    const step = (last - first) / lefts.length;
    return lefts.map((_, index) => first + step * index);
  }
  return lefts;
}

export function placeRow(
  day: Pick<CalendarDay, "plans" | "stands">,
  scale: RowScale,
): PlacedRow {
  const size = scale.isWide ? SIZES.wide : SIZES.phone;
  const inRow = day.plans.filter(isInRow);
  const loose = inRow
    .filter(({ start, place }) => start === null && place === null)
    .map((plan) => ({ plan, start: SOMETIME, end: SOMETIME + 60 }));
  const plans = [...timed({ plans: inRow }), ...loose].sort(
    (a, b) => a.start - b.start,
  );
  const first = size.day;
  const last = scale.width - size.night;

  const lanes: { plan: CalendarPlan; start: number; end: number }[][] = [
    [],
    [],
  ];
  const rest: typeof plans = [];
  const halves = new Map<string, 0 | 1>();
  if (scale.isWide) {
    for (const one of plans) {
      const lane = lanes.find((some) =>
        some.every(({ end }) => end <= one.start),
      );
      if (!lane) {
        rest.push(one);
        continue;
      }
      if (lane === lanes[1]) {
        // Both are thin where they meet, and whole everywhere else.
        for (const other of lanes[0]) {
          if (other.end > one.start && other.start < one.end) {
            halves.set(other.plan.key, 0);
            halves.set(one.plan.key, 1);
          }
        }
      }
      lane.push(one);
    }
  } else {
    lanes[0] = plans;
  }

  const wishOf = ({ plan, start, end }: (typeof plans)[number]): Wish => {
    const shared = {
      key: plan.key,
      plan,
      stand: null,
      figures: figuresOf(plan),
      half: halves.get(plan.key) ?? null,
      weight: weightOf(plan),
    };
    if (!scale.isWide) {
      const wide = plan.picture.isRide ? size.ride : size.building;
      const middle = plan.picture.isRide ? (start + end) / 2 : start;
      const from = xAt(middle, scale) - wide / 2;
      const least = wide * 0.55;
      return { ...shared, start: from, wide, least, picture: least };
    }
    const from = xAt(start, scale);
    const picture = shared.half === null ? size.building + 14 : 32;
    const name = plan.short.length * LETTER + 14;
    return {
      ...shared,
      start: from,
      wide: Math.max(xAt(end, scale) - from, picture + name) + GAP,
      // On two lines a name needs a little more than half the room.
      least:
        picture +
        (shared.half === null && name > 80 ? name * 0.62 : name) +
        GAP,
      picture: picture + GAP,
    };
  };
  const standing = day.stands.map(
    (stand): Wish => ({
      key: stand.key,
      plan: null,
      stand,
      figures: 1,
      half: null,
      start: xAt(stand.at, scale) + size.figure,
      wide: 0,
      least: 0,
      picture: 0,
      weight: 0,
    }),
  );

  const layOut = (wishes: Wish[], from: number, to: number): Item[] => {
    wishes.sort((a, b) => a.start - b.start);
    const fitted = withRoom(wishes, to - from, size.figure);
    const lefts = setOut(fitted, from, to, size.figure);
    return wishes.map(
      ({ start: _, wide, least, picture: __, weight: ___, ...wish }, at) => {
        const itself = lefts[at] + wish.figures * size.figure;
        const until = lefts[at + 1] ?? to;
        const width =
          scale.isWide && wish.plan
            ? Math.max(Math.min(wide, until - itself) - GAP, size.building)
            : wide;
        return {
          ...wish,
          left: Math.round(lefts[at]),
          at: Math.round(itself),
          width: Math.round(width),
          isNamed: scale.isWide && width >= least - GAP - 1,
        };
      },
    );
  };
  const items = layOut([...lanes[0].map(wishOf), ...standing], first, last);
  // The lower bars stay between the whole ones before and after them.
  const whole = items.filter(({ plan, half }) => plan && half === null);
  const startOf = new Map(plans.map(({ plan, start }) => [plan.key, start]));
  const between = new Map<string, Wish[]>();
  for (const one of lanes[1]) {
    const next = whole.findIndex(
      ({ key }) => (startOf.get(key) ?? 0) >= one.start,
    );
    const from = next < 0 ? whole.at(-1) : whole[next - 1];
    const edges = `${from ? from.at + from.width + GAP : first} ${next < 0 ? last : whole[next].left}`;
    between.set(edges, [...(between.get(edges) ?? []), wishOf(one)]);
  }
  for (const [edges, wishes] of between) {
    const [from, to] = edges.split(" ").map(Number);
    items.push(...layOut(wishes, from, to));
  }
  items.sort((a, b) => a.left - b.left);
  return {
    items,
    folded:
      rest.length > 0
        ? {
            left: Math.round(
              Math.min(
                Math.max(...items.map(({ at, width }) => at + width)) + GAP,
                last - 44,
              ),
            ),
            plans: rest.map(({ plan }) => plan),
          }
        : null,
  };
}

/** Where a sign fits that must not stand in front of anything. */
export function freeSpot(
  taken: { from: number; to: number }[],
  width: number,
  /** Where it would like to begin, and the edges it stays between. */
  wish: number,
  first: number,
  last: number,
): number | null {
  const isFree = (at: number) =>
    at >= first &&
    at + width <= last &&
    taken.every(({ from, to }) => to <= at || at + width <= from);
  const spots = [wish, first, ...taken.map(({ to }) => to)]
    .map((at) => Math.max(at, first))
    .filter(isFree);
  // After what brought them there, or else as near to it as there is room.
  const after = spots.filter((at) => at >= wish);
  if (after.length > 0) return Math.min(...after);
  return spots.length > 0 ? Math.max(...spots) : null;
}

/** Where the name of a new place goes in the row of the day they arrive. */
export function signSpot(
  name: string,
  { items }: PlacedRow,
  scale: RowScale,
  /** What else stands there: the dashed "Plan" of an empty day. */
  more: { from: number; to: number }[] = [],
): number {
  const size = scale.isWide ? SIZES.wide : SIZES.phone;
  const width = signWidth(name);
  const last = scale.width - size.night;
  const arrival = items.findLast(({ plan }) => plan?.picture.isRide);
  const wish = arrival ? arrival.at + arrival.width + 6 : xAt(9 * 60, scale);
  // On a phone the sign hangs over the buildings; only she is as tall.
  const taken = items.flatMap(({ left, at, width }) =>
    scale.isWide || at > left
      ? [{ from: left - 4, to: (scale.isWide ? at + width : at) + 4 }]
      : [],
  );
  return (
    freeSpot([...taken, ...more], width, wish, size.day, last) ??
    // On a full day it hangs beside tonight's house, where the row is wide.
    (scale.isWide ? last + 4 : Math.min(wish, last - width))
  );
}

export const signWidth = (name: string) => Math.round(name.length * 7.2 + 18);

/** At most this many names under the road. */
const MOST_NAMES = 4;

/**
 * What a day is about in one line: up to four of its plans, in their order.
 * Where there is no room for all, the booked and dressed ones stay.
 */
export function namesOf(
  { plans }: Pick<CalendarDay, "plans">,
  /** How many letters fit on the line. */
  room: number,
): { names: string; more: number } {
  const inRow = plans.filter(isInRow);
  const firm = inRow.filter(({ status }) => status !== "idea");
  const all = firm.length > 0 ? firm : inRow;
  const byWeight = all
    .map((plan, index) => ({ plan, index }))
    .sort((a, b) => weightOf(b.plan) - weightOf(a.plan) || a.index - b.index);
  const kept: typeof byWeight = [];
  const say = (some: typeof byWeight) =>
    [...some]
      .sort((a, b) => a.index - b.index)
      .map(({ plan }) => plan.short)
      .join(", ");
  for (const one of byWeight) {
    if (kept.length === MOST_NAMES) break;
    const isLast = kept.length + 1 === all.length;
    if (
      kept.length === 0 ||
      say([...kept, one]).length <= room - (isLast ? 0 : 4)
    ) {
      kept.push(one);
    }
  }
  return { names: say(kept), more: all.length - kept.length };
}
