/**
 * Where each packed thing lies in the open bag. Long things lie at the back
 * and small ones in front, overlapping a little, the way a person lays them
 * in. More things are drawn smaller; past that, the newest stay in sight and
 * the rest are counted. The same things always lie in the same places.
 */

export type Lying = {
  id: string;
  /** How big it is drawn when there is room for everything. */
  w: number;
  h: number;
  /** A small object, which must not lie on top of clothes. */
  isSmall?: boolean;
  /** How wide the name under it is, which never gets smaller. */
  label?: number;
};

/** The inside of the bag, and how much larger than usual things are in it. */
export type Inside = {
  width: number;
  height: number;
  scale: number;
  /** Where it starts in the drawing, when that is not the usual corner. */
  x?: number;
  y?: number;
};

export type Spot = {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  /** In degrees. */
  turn: number;
  /** 0 is the row at the back. */
  row: number;
};

/** Nothing gets smaller than this along its longer side: a thumb must hit it. */
const SMALLEST = 44;
/** A few things are drawn larger, while they lie beside each other. */
const LARGER = [1.3, 1.15];
const SIZES = [1, 0.92, 0.84, 0.77, 0.7, 0.64, 0.58, 0.52, 0.46];
/** How much wider than the bag a row may be; the extra is overlap. */
const CROWDED = 1.25;
/** How much of a thing the row in front of it leaves in sight. */
const IN_SIGHT = 0.5;
const LARGEST_GAP = 22;
/** A thing this much shorter than its row starts one of its own. */
const MUCH_SHORTER = 0.62;

/** A steady number from 0 to 1 for a thing, so it always lies the same way. */
export function steady(id: string, salt = 0): number {
  let hash = 2166136261 ^ salt;
  for (let at = 0; at < id.length; at++) {
    hash = Math.imul(hash ^ id.charCodeAt(at), 16777619);
  }
  return ((hash ^ (hash >>> 15)) >>> 0) / 4294967296;
}

type Sized = Lying & { order: number };

function sized(things: Lying[], size: number): Sized[] {
  return things.map((thing, order) => {
    const longest = Math.max(thing.w, thing.h);
    const by = Math.max(size, Math.min(1, SMALLEST / longest));
    return {
      id: thing.id,
      order,
      w: Math.max(thing.w * by, thing.label ?? 0),
      h: thing.h * by,
    };
  });
}

const widthOf = (row: Sized[]) => row.reduce((sum, { w }) => sum + w, 0);
const heightOf = (row: Sized[]) => Math.max(...row.map(({ h }) => h));

/** Longest first into rows from the back, or null when they do not fit. */
function intoRows(things: Sized[], inside: Inside): Sized[][] | null {
  const rows: Sized[][] = [[]];
  for (const thing of [...things].sort((a, b) => b.h - a.h)) {
    const row = rows[rows.length - 1];
    const isFull = widthOf(row) + thing.w > inside.width * CROWDED;
    const isDone =
      widthOf(row) > inside.width * 0.7 &&
      thing.h < heightOf(row) * MUCH_SHORTER;
    if (row.length > 0 && (isFull || isDone)) {
      rows.push([thing]);
    } else {
      row.push(thing);
    }
  }
  const behind = rows.slice(0, -1);
  const needed =
    behind.reduce((sum, row) => sum + heightOf(row) * IN_SIGHT, 0) +
    heightOf(rows[rows.length - 1]);
  return needed <= inside.height ? rows : null;
}

function placeRows(rows: Sized[][], inside: Inside): Spot[] {
  const last = rows.length - 1;
  const steps = rows.slice(0, last).map((row) => heightOf(row) * IN_SIGHT);
  const spare =
    inside.height - heightOf(rows[last]) - steps.reduce((a, b) => a + b, 0);
  let next = last === 0 ? spare / 2 : 0;
  return rows.flatMap((unordered, row) => {
    const top = Math.min(next, inside.height - heightOf(unordered));
    if (row < last) next = top + steps[row] + spare / last;
    // In the order they were listed, so a row is not a staircase of heights.
    const things = [...unordered].sort((a, b) => a.order - b.order);
    const total = widthOf(things);
    const room = inside.width - total;
    const end = things[things.length - 1].w;
    const gap = Math.min(
      room / (things.length + 1),
      LARGEST_GAP * inside.scale,
    );
    // Crowded, they overlap evenly from wall to wall.
    const squeeze = total > end ? (inside.width - end) / (total - end) : 1;
    let along = room > 0 ? (room - gap * (things.length - 1)) / 2 : 0;
    return things.map(({ id, w, h }) => {
      const x = along;
      along += room > 0 ? w + gap : w * squeeze;
      const lean = h > w * 1.6 ? 3 : 6;
      return {
        id,
        x,
        y: top + (row === last ? heightOf(things) - h : 0),
        w,
        h,
        turn: Math.round((steady(id) * 2 - 1) * lean * 10) / 10,
        row,
      };
    });
  });
}

type Laid = { spots: Spot[]; hidden: string[] };

/**
 * `things` from the first packed to the last. Small ones among clothes have a
 * strip of their own along the bottom.
 */
export function layOut(things: Lying[], inside: Inside): Laid {
  const small = things.filter(({ isSmall }) => isSmall);
  if (small.length === 0 || small.length === things.length) {
    return layTogether(things, inside);
  }
  const strip = stripOf(small, inside);
  const { spots, hidden } = layTogether(
    things.filter(({ isSmall }) => !isSmall),
    { ...inside, height: strip.top - BETWEEN },
  );
  return { spots: [...spots, ...strip.spots], hidden };
}

/** The least of it that a thumb still finds. */
const STRIPE = 28;
/**
 * How large clothes hang, and how much of each the next one leaves in sight:
 * a little smaller and a little closer by turns, until they fit.
 */
const HUNG = [
  [1, 0.67],
  [0.9, 0.6],
  [0.85, 0.5],
  [0.8, 0.42],
  [0.75, 0.36],
  [0.7, 0.3],
  [0.6, 0.3],
  [0.5, 0.25],
];

/**
 * Clothes on a rail: the longest at the back and at the left, each overlapping
 * the one before it. More than fit are counted, and the newest stay in sight.
 */
export function hangUp(things: Lying[], inside: Inside): Laid {
  for (let from = 0; from < things.length; from++) {
    const shown = things
      .slice(from)
      .map((thing, order) => ({ ...thing, order }))
      .sort((a, b) => b.h - a.h || a.order - b.order);
    const last = shown[shown.length - 1];
    const largest = Math.min(inside.height / shown[0].h, inside.scale);
    for (const [size, next] of HUNG) {
      const by = largest * size;
      const steps = shown
        .slice(0, -1)
        .map(({ w }) => Math.max(w * by * next, Math.min(w * by, STRIPE)));
      const across = steps.reduce((sum, one) => sum + one, last.w * by);
      if (across > inside.width) continue;
      let x = (inside.width - across) / 2;
      return {
        spots: shown.map(({ id, w, h }, row) => {
          const spot = { id, x, y: 0, w: w * by, h: h * by, turn: 0, row };
          x += steps[row] ?? 0;
          return spot;
        }),
        hidden: things.slice(0, from).map(({ id }) => id),
      };
    }
  }
  return { spots: [], hidden: [] };
}

const BETWEEN = 5;

/**
 * Small things side by side along the bottom, in one row if they can be. They
 * never overlap, so when they are many they lie in a second one above it.
 */
function stripOf(things: Lying[], { width, height, scale }: Inside) {
  const full = things.map((thing) => ({
    ...thing,
    w: thing.w * scale,
    h: thing.h * scale,
  }));
  const room = (row: Sized[]) => widthOf(row) + BETWEEN * (row.length - 1);
  const size = SIZES.find((one) => room(sized(full, one)) <= width);
  const rows: Sized[][] = [[]];
  for (const thing of sized(full, size ?? SIZES[SIZES.length - 1])) {
    const row = rows[rows.length - 1];
    if (row.length > 0 && room([...row, thing]) > width) rows.push([thing]);
    else row.push(thing);
  }
  let bottom = height;
  const spots = rows.reverse().flatMap((row, up) => {
    const floor = bottom;
    bottom -= heightOf(row) + BETWEEN;
    const gap = Math.min(
      (width - widthOf(row)) / (row.length + 1),
      LARGEST_GAP * scale,
    );
    let along = (width - widthOf(row) - gap * (row.length - 1)) / 2;
    return row.map(({ id, w, h }): Spot => {
      const x = along;
      along += w + gap;
      return { id, x, y: floor - h, w, h, turn: 0, row: things.length - up };
    });
  });
  return { top: bottom + BETWEEN, spots };
}

function layTogether(things: Lying[], inside: Inside): Laid {
  const full = things.map((thing) => ({
    ...thing,
    w: thing.w * inside.scale,
    h: thing.h * inside.scale,
  }));
  for (const size of LARGER) {
    const row = sized(full, size);
    if (
      row.length > 0 &&
      widthOf(row) <= inside.width * 0.8 &&
      heightOf(row) <= inside.height
    ) {
      return { spots: placeRows([row], inside), hidden: [] };
    }
  }
  for (let from = 0; from < full.length; from++) {
    const shown = full.slice(from);
    // Once some have to go, those that stay are drawn at their smallest.
    for (const size of from === 0 ? SIZES : SIZES.slice(-1)) {
      const rows = intoRows(sized(shown, size), inside);
      if (rows) {
        return {
          spots: placeRows(rows, inside),
          hidden: things.slice(0, from).map(({ id }) => id),
        };
      }
    }
  }
  return { spots: [], hidden: things.map(({ id }) => id) };
}
