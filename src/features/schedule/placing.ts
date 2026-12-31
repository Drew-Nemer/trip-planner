import type { CalendarDay, CalendarPlan, CalendarStand } from "./calendar-plan";

/**
 * Where everything on a day stands, in pixels down from the first hour. A
 * plan starts at its hour and is as tall as it is long. What is too short to
 * be read gets the room it needs, and moves what comes after it a little.
 */

/** What stands apart from its neighbors when the calendar is drawn. */
export type Scale = {
  /** One hour, in pixels. */
  hour: number;
  /** The shortest a plan is drawn: room for its picture and its name. */
  least: number;
  /** A moment, written straight on the sky. */
  line: number;
  /** How tall she stands. */
  figure: number;
};

/** The least sky between two things. */
const GAP = 2;
/** More plans than this at one time are folded behind "2 more". */
const BESIDE = 2;

type Box = { top: number; height: number };

export type PlacedPlan = Box & {
  plan: CalendarPlan;
  /** Which half of the column it takes, or null for all of it. */
  half: 0 | 1 | null;
  /** The head of whoever stands on a plan below reaches up into this one. */
  isShaded: boolean;
  /** How tall whoever stands on it can be: to the feet of the one above. */
  headroom: number;
};
export type PlacedLine = {
  plan: CalendarPlan;
  top: number;
  /** The head of whoever stands on a plan below reaches up into it. */
  isShaded: boolean;
};
export type PlacedStand = { stand: CalendarStand; top: number };
/** Plans that found no room beside two others, behind one button. */
export type Folded = { key: string; top: number; plans: CalendarPlan[] };

export type PlacedDay = {
  plans: PlacedPlan[];
  lines: PlacedLine[];
  stands: PlacedStand[];
  folded: Folded[];
  /** With no hour and no part of the day: they stand above the hours. */
  anyTime: CalendarPlan[];
  /** Someone's head reaches above the first hour. */
  isHeadAbove: boolean;
  /** Where the last thing ends. */
  foot: number;
};

type Wish = {
  /** Where it would like to start. */
  top: number;
  /** The room it cannot do without. */
  needs: number;
  /** How hard it is to push. */
  weight: number;
};

/**
 * Moves things apart until each has the room it needs, in the order given
 * and by as little as possible altogether; heavier things move less. (Pool
 * adjacent violators, on the starts with everything above taken off.)
 */
export function apart(wishes: Wish[], gap = GAP): number[] {
  const above: number[] = [];
  let sum = 0;
  for (const { needs } of wishes) {
    above.push(sum);
    sum += needs + gap;
  }
  const pools: { total: number; weight: number; count: number }[] = [];
  wishes.forEach(({ top, weight }, index) => {
    let pool = { total: (top - above[index]) * weight, weight, count: 1 };
    for (
      let last = pools.at(-1);
      last && last.total / last.weight > pool.total / pool.weight;
      last = pools.at(-1)
    ) {
      pools.pop();
      pool = {
        total: last.total + pool.total,
        weight: last.weight + pool.weight,
        count: last.count + pool.count,
      };
    }
    pools.push(pool);
  });
  return pools
    .flatMap(({ total, weight, count }) =>
      Array.from({ length: count }, () => Math.round(total / weight)),
    )
    .map((start, index) => Math.max(start, 0) + above[index]);
}

type Timed = { plan: CalendarPlan; start: number; end: number };

/** How long a plan for a part of the day is drawn. */
const LOOSE = 60;

/** The plans that stand on the hours, in order, with when they are drawn. */
export function timed(day: Pick<CalendarDay, "plans">): Timed[] {
  const all = day.plans
    .filter(({ isMoment }) => !isMoment)
    .flatMap((plan): Timed[] => {
      const start = plan.start ?? plan.place;
      return start === null
        ? []
        : [{ plan, start, end: plan.end ?? start + LOOSE }];
    })
    .sort((a, b) => a.start - b.start || b.end - a.end);
  // An hour nobody stated does not run into the plan after it.
  return all.map((one, index) => {
    if (one.plan.hasEnd) return one;
    const next = all.slice(index + 1).find(({ start }) => start > one.start);
    return next && next.start < one.end ? { ...one, end: next.start } : one;
  });
}

/** Groups plans that share some time with each other. */
function tangles(plans: Timed[]): Timed[][] {
  const groups: Timed[][] = [];
  let end = Number.NEGATIVE_INFINITY;
  for (const plan of plans) {
    if (plan.start < end) groups[groups.length - 1].push(plan);
    else groups.push([plan]);
    end = Math.max(end, plan.end);
  }
  return groups;
}

/** Each in the first half that is free; the rest found no room. */
function halves(
  plans: Timed[],
  held?: string,
): { sides: Timed[][]; rest: Timed[] } {
  const sides: Timed[][] = [];
  const rest: Timed[] = [];
  // A maybe gives way to what is going ahead, and everything to what is held:
  // folded away it would be gone from under the finger.
  const turn = ({ plan }: Timed) =>
    plan.key === held ? 0 : plan.status === "idea" ? 2 : 1;
  const byRight = [...plans].sort((a, b) => turn(a) - turn(b));
  const isFree = (side: Timed[], { start, end }: Timed) =>
    side.every((other) => other.end <= start || end <= other.start);
  for (const plan of byRight) {
    const side = sides.find((one) => isFree(one, plan));
    if (side) side.push(plan);
    else if (sides.length < BESIDE) sides.push([plan]);
    else rest.push(plan);
  }
  const inTime = (a: Timed, b: Timed) => a.start - b.start;
  for (const side of sides) side.sort(inTime);
  sides.sort((a, b) => inTime(a[0], b[0]));
  return { sides, rest: rest.sort(inTime) };
}

type Tangle = Box & {
  start: number;
  plans: Omit<PlacedPlan, "isShaded" | "headroom">[];
  folded: Folded | null;
};

/** Room for "2 more" under what it stands beside. */
const MORE = 26;

/** Lays out plans that overlap, from the top of the first one. */
function untangle(group: Timed[], scale: Scale, held?: string): Tangle {
  const { start } = group[0];
  const toPx = (minutes: number) => (minutes / 60) * scale.hour;
  const tall = ({ start, end }: Timed) =>
    Math.max(toPx(end - start) - GAP, scale.least);
  const { sides, rest } = halves(group, held);
  const plans = sides.flatMap((side, half) => {
    const tops = apart(
      side.map((one) => ({
        top: toPx(one.start - start),
        needs: tall(one),
        weight: 1,
      })),
    );
    return side.map((one, index) => ({
      plan: one.plan,
      top: tops[index],
      height: tall(one),
      half: sides.length > 1 ? (half as 0 | 1) : null,
    }));
  });
  const footOf = (some: Box[]) =>
    Math.max(...some.map(({ top, height }) => top + height));
  let folded: Folded | null = null;
  if (rest.length > 0) {
    // Under the right half, which is made shorter where it has no room.
    const right = plans.filter(({ half }) => half === 1);
    const last = right[right.length - 1];
    const top = Math.max(footOf(plans) - MORE, last.top + scale.least + GAP);
    last.height = Math.min(last.height, top - GAP - last.top);
    folded = {
      key: `${rest[0].plan.key}:more`,
      top,
      plans: rest.map(({ plan }) => plan),
    };
  }
  const height = Math.max(
    footOf(plans),
    folded ? folded.top + MORE : Number.NEGATIVE_INFINITY,
  );
  return { start, top: 0, height, plans, folded };
}

/** With no hour and no part of the day. */
export const isAnyTime = ({ start, place }: CalendarPlan) =>
  start === null && place === null;

/** Puts one day's plans, lines and looks where they stand. */
export function placeDay(
  day: Pick<CalendarDay, "plans" | "stands">,
  scale: Scale,
  /** Minutes after midnight at the top. */
  from: number,
  /** The plan that is being carried, which always stays in sight. */
  held?: string,
): PlacedDay {
  type Thing =
    | { is: "line"; at: number; it: CalendarPlan }
    | { is: "stand"; at: number; it: CalendarStand }
    | { is: "plans"; at: number; it: Tangle };
  const order = { line: 0, stand: 1, plans: 2 };
  const things: Thing[] = [
    ...day.plans.flatMap((it) => {
      const at = it.isMoment ? (it.start ?? it.place) : null;
      return at === null ? [] : [{ is: "line" as const, at, it }];
    }),
    ...day.stands.map((it) => ({ is: "stand" as const, at: it.at, it })),
    ...tangles(timed(day)).map((group) => {
      const it = untangle(group, scale, held);
      return { is: "plans" as const, at: it.start, it };
    }),
  ].sort((a, b) => a.at - b.at || order[a.is] - order[b.is]);

  const { line, least, figure } = scale;
  const tops = apart(
    things.map((thing): Wish => {
      const at = ((thing.at - from) / 60) * scale.hour;
      if (thing.is === "line") {
        return { top: at - line / 2, needs: line, weight: 1 };
      }
      return thing.is === "stand"
        ? { top: at, needs: least, weight: 2 }
        : { top: at, needs: thing.it.height, weight: 40 };
    }),
  );

  const placed: PlacedDay = {
    plans: [],
    lines: [],
    stands: [],
    folded: [],
    anyTime: day.plans.filter(isAnyTime),
    isHeadAbove: false,
    foot: 0,
  };
  things.forEach((thing, index) => {
    const top = tops[index];
    if (thing.is === "line") {
      placed.lines.push({ plan: thing.it, top, isShaded: false });
    } else if (thing.is === "stand") {
      placed.stands.push({ stand: thing.it, top });
    } else {
      const { plans, folded } = thing.it;
      placed.plans.push(
        ...plans.map((one) => ({
          ...one,
          top: top + one.top,
          isShaded: false,
          headroom: figure,
        })),
      );
      if (folded) placed.folded.push({ ...folded, top: top + folded.top });
    }
    const height =
      thing.is === "line"
        ? line
        : thing.is === "stand"
          ? least
          : thing.it.height;
    placed.foot = Math.max(placed.foot, top + height);
  });

  // Whoever stands on a short plan reaches up over the one above it.
  const heads = [
    ...placed.plans
      .filter(({ plan }) => plan.changes.length > 0 || plan.isBare)
      .map(({ plan, top, height, half }) => ({
        key: plan.key,
        foot: top + height,
        half,
        tall: figure,
      })),
    ...placed.stands.map(({ stand, top }) => ({
      key: stand.key,
      foot: top + least,
      half: null,
      tall: figure,
    })),
  ];
  // Two of them never stand in each other: the lower one is drawn smaller.
  for (const one of placed.plans) {
    const head = heads.find(({ key }) => key === one.plan.key);
    if (!head) continue;
    const above = heads.filter(
      ({ foot, half }) =>
        foot < head.foot && (half === 0) === (head.half === 0),
    );
    const free = head.foot - Math.max(...above.map(({ foot }) => foot));
    head.tall = Math.min(figure, Math.max(free, least));
    one.headroom = head.tall;
  }
  placed.isHeadAbove = heads.some(({ foot, tall }) => foot < tall);
  for (const one of placed.plans) {
    const foot = one.top + one.height;
    one.isShaded = heads.some(
      (head) =>
        head.foot > foot &&
        head.foot - head.tall < foot - 6 &&
        // She stands at the right end of what she stands on.
        (one.half === 0) === (head.half === 0),
    );
  }
  for (const one of placed.lines) {
    const foot = one.top + line;
    one.isShaded = heads.some(
      (head) => head.foot > foot && head.foot - head.tall < foot,
    );
  }
  return placed;
}

/** What stays free above the first plan in sight, and below the last. */
const AIR = 14;

/**
 * How far down the calendar opens, in pixels. Usually where it is told to, and
 * further if a day in view would look empty because its first plan, down to its
 * name, lies below the edge. Only if that hides neither the present hour nor
 * what another day begins with, which for a day without hours is the strip
 * above them. Where that leaves too little room, the end of a name gives way.
 * The strip is never cut.
 */
export function opensAt(
  usual: number,
  inView: Pick<PlacedDay, "plans" | "anyTime">[],
  {
    strip,
    room,
    least,
    named,
    now,
  }: {
    strip: number;
    room: number;
    /** The least of a plan that says something: its picture and its hour. */
    least: number;
    /** How far down its name reaches. */
    named: number;
    now: number | null;
  },
): number {
  const firsts = inView.flatMap(({ plans, anyTime }) => {
    if (plans.length === 0)
      return anyTime.length ? [{ top: 0, height: 0 }] : [];
    const top = Math.min(...plans.map(({ top }) => top));
    const heights = plans.flatMap((one) => (one.top === top ? one.height : []));
    return [{ top: strip + top, height: Math.max(...heights) }];
  });
  const toShow = (most: number) =>
    Math.max(...firsts.map(({ top, height }) => top + Math.min(height, most))) +
    AIR -
    room;
  const allowed =
    Math.min(...firsts.map(({ top }) => top), now ?? Number.POSITIVE_INFINITY) -
    AIR;
  const top = Math.min(Math.max(toShow(named), strip), allowed);
  const isWorthIt = top >= Math.max(toShow(least), strip, usual);
  return toShow(named) > usual && isWorthIt ? top : usual;
}
