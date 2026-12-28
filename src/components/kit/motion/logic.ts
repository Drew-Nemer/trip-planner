/**
 * The arithmetic behind the movement, kept apart from the screen so it can be
 * tested without a browser.
 */

// ── Pulling a piece out of a row ──────────────────────────────────────────

/** Which way the row a piece sits in scrolls: sideways, up and down, or not. */
export type PullAxis = "x" | "y" | "none";

/** How far a finger travels before a piece lifts, and a mouse before it does. */
export const PULL_DISTANCE = 12;
export const PULL_DISTANCE_MOUSE = 5;
/** Travel along the row's own direction that means "scrolling", not "pulling". */
const SCROLL_ALLOWANCE = 8;

/**
 * What a press that has moved by (dx, dy) means. A finger that goes along
 * the row first is scrolling it, so the pull is given up. A finger that goes
 * across the row lifts the piece at once, with no press-and-hold.
 */
export function pullDecision(
  dx: number,
  dy: number,
  finger: boolean,
  axis: PullAxis,
): "wait" | "lift" | "scroll" {
  if (!finger) {
    return Math.hypot(dx, dy) >= PULL_DISTANCE_MOUSE ? "lift" : "wait";
  }
  const along = axis === "x" ? Math.abs(dx) : axis === "y" ? Math.abs(dy) : 0;
  const across =
    axis === "x"
      ? Math.abs(dy)
      : axis === "y"
        ? Math.abs(dx)
        : Math.hypot(dx, dy);
  if (across >= PULL_DISTANCE) return "lift";
  return along > SCROLL_ALLOWANCE && along > across ? "scroll" : "wait";
}

export type Box = { left: number; top: number; right: number; bottom: number };

/** The first box the point is inside, or null. */
export function boxAt<T extends { box: Box }>(
  boxes: T[],
  x: number,
  y: number,
): T | null {
  return (
    boxes.find(
      ({ box }) =>
        x >= box.left && x <= box.right && y >= box.top && y <= box.bottom,
    ) ?? null
  );
}

/**
 * The box a piece would drop on: the one under the point, or else the one
 * whose middle is nearest within `within` pixels. A fingertip hides what it
 * points at, so a small target such as a pin on the board gets some reach.
 */
export function dropBox<T extends { box: Box }>(
  boxes: T[],
  x: number,
  y: number,
  within = 0,
): T | null {
  const under = boxAt(boxes, x, y);
  if (under || within <= 0) return under;
  let best: T | null = null;
  let reach = within;
  for (const each of boxes) {
    const distance = Math.hypot(
      (each.box.left + each.box.right) / 2 - x,
      (each.box.top + each.box.bottom) / 2 - y,
    );
    if (distance <= reach) {
      best = each;
      reach = distance;
    }
  }
  return best;
}

// ── Press and hold, and swiping a row sideways ────────────────────────────

/** How long a finger rests before a hold counts, and how far it may drift. */
export const HOLD_MS = 350;
export const HOLD_SLOP = 8;

/**
 * Touches that start this close to the side of the screen are left alone:
 * that strip is the iPhone's own swipe back and forward.
 */
export const EDGE_GUARD = 24;

/**
 * What the first movement of a finger on a swipeable row means. It has to
 * travel 10px before anyone decides, and a swipe has to be clearly sideways,
 * so scrolling the page up and down never drags a row along.
 */
export function swipeStart(
  dx: number,
  dy: number,
  can: { right: boolean; left: boolean },
): "wait" | "swipe" | "scroll" {
  if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return "wait";
  if (Math.abs(dx) <= Math.abs(dy) * 1.2) return "scroll";
  return (dx > 0 ? can.right : can.left) ? "swipe" : "scroll";
}

/**
 * Whether letting go finishes the swipe: far enough (a third of the row, at
 * most 96px), or a quick flick of at least 40px.
 */
export function swipeDone(
  dx: number,
  width: number,
  milliseconds: number,
): boolean {
  const far = Math.abs(dx) >= Math.min(96, width * 0.35);
  const flick =
    Math.abs(dx) >= 40 && Math.abs(dx) / Math.max(milliseconds, 1) > 0.5;
  return far || flick;
}

// ── Moving a row within a list or to another ──────────────────────────────

/**
 * Where a row would land among the others: before the first row whose middle
 * is below the pointer. `middles` are the other rows' middles, top to bottom.
 */
export function landingIndex(middles: number[], y: number): number {
  const index = middles.findIndex((middle) => y < middle);
  return index === -1 ? middles.length : index;
}

export type Lists<T> = { id: string; rows: T[] }[];
export type Place = { list: string; index: number };

/** Where a row is now. */
export function placeOf<T extends { id: string }>(
  lists: Lists<T>,
  rowId: string,
): Place | null {
  for (const list of lists) {
    const index = list.rows.findIndex((row) => row.id === rowId);
    if (index !== -1) return { list: list.id, index };
  }
  return null;
}

/**
 * The lists with one row moved. `to.index` counts the rows of the list it
 * lands in without the moved row itself. Unknown rows and lists change
 * nothing.
 */
export function moveRow<T extends { id: string }>(
  lists: Lists<T>,
  rowId: string,
  to: Place,
): Lists<T> {
  const from = placeOf(lists, rowId);
  if (!from || !lists.some((list) => list.id === to.list)) return lists;
  const row = lists.find((list) => list.id === from.list)?.rows[from.index];
  if (!row) return lists;
  return lists.map((list) => {
    let rows = list.rows;
    if (list.id === from.list) rows = rows.filter((each) => each.id !== rowId);
    if (list.id === to.list) {
      const index = Math.max(0, Math.min(to.index, rows.length));
      rows = [...rows.slice(0, index), row, ...rows.slice(index)];
    }
    return rows === list.rows ? list : { ...list, rows };
  });
}

/**
 * One step up or down for a row moved with the keyboard or the arrow
 * buttons: within its list, and from the end of one list onto the start of
 * the next. Null when there is nowhere further to go.
 */
export function stepPlace(
  sizes: { id: string; size: number }[],
  from: Place,
  direction: -1 | 1,
): Place | null {
  const at = sizes.findIndex((list) => list.id === from.list);
  if (at === -1) return null;
  const others = sizes[at].size - 1;
  if (direction === 1) {
    if (from.index < others) return { list: from.list, index: from.index + 1 };
    const next = sizes[at + 1];
    return next ? { list: next.id, index: 0 } : null;
  }
  if (from.index > 0) return { list: from.list, index: from.index - 1 };
  const previous = sizes[at - 1];
  return previous ? { list: previous.id, index: previous.size } : null;
}

// ── A number that rolls ───────────────────────────────────────────────────

export type RollCell = {
  /** Stable for a column counted from the right, so tens stay tens. */
  key: string;
  char: string;
  /** What stood here before, when it was different. */
  was: string | null;
  /** A column the number did not have before, as when 9 becomes 10. */
  isNew: boolean;
};

/**
 * The characters of a number with what each replaced, lined up from the
 * right so that 9 becoming 10 rolls the units and brings in a new tens.
 */
export function rollCells(previous: string, next: string): RollCell[] {
  return [...next].map((char, index) => {
    const fromRight = next.length - index;
    const before = previous[previous.length - fromRight];
    return {
      key: `c${fromRight}`,
      char,
      was: before !== undefined && before !== char ? before : null,
      isNew: before === undefined,
    };
  });
}

// ── The trail ─────────────────────────────────────────────────────────────

/**
 * How much of a trail is drawn, from 0 to 1: down to a line across the
 * screen. `top` and `height` are the trail's place on screen, `viewport` the
 * screen's height, `remaining` how far the page can still scroll. When the
 * page ends before the trail's end could reach the line, the line moves down
 * to meet it, so a trail always finishes.
 */
export function trailDrawn(
  top: number,
  height: number,
  viewport: number,
  remaining: number,
  line = 0.7,
): number {
  if (height <= 0) return 1;
  const lowest = top + height - Math.max(remaining, 0);
  const at = Math.max(viewport * line, Math.min(lowest, viewport));
  return Math.max(0, Math.min((at - top) / height, 1));
}

// ── A card that leans ─────────────────────────────────────────────────────

/**
 * How far a card leans toward a point on it, in degrees: `rx` about its
 * horizontal middle (top edge away when the point is high), `ry` about its
 * vertical middle. The middle of the card is flat.
 */
export function leanToward(
  box: { left: number; top: number; width: number; height: number },
  x: number,
  y: number,
  max: number,
): { rx: number; ry: number } {
  if (box.width <= 0 || box.height <= 0) return { rx: 0, ry: 0 };
  const across = Math.max(
    -1,
    Math.min(((x - box.left) / box.width) * 2 - 1, 1),
  );
  const down = Math.max(-1, Math.min(((y - box.top) / box.height) * 2 - 1, 1));
  // +0 keeps a dead-centre point from reading as "minus zero degrees".
  return { rx: -down * max + 0, ry: across * max + 0 };
}

// ── The board ─────────────────────────────────────────────────────────────

/** How much board one row of stops takes, in pixels, before it is tilted. */
export const BOARD_ROW = 148;

/** How many rows the board has, and how tall it is on screen. */
export function boardSize(stops: number, columns: number) {
  const rows = Math.max(1, Math.ceil(stops / columns));
  return { rows, height: rows * BOARD_ROW + 12 };
}

/** A place on the board, in hundredths of its width and depth. */
export type Spot = { x: number; y: number };

/**
 * Where each stop stands. The path starts at the top left and winds back and
 * forth down the board, so the day reads the way a page does, rising and
 * dipping a little so it looks like a path and not like a table.
 */
export function boardSpots(stops: number, columns: number): Spot[] {
  const { rows } = boardSize(stops, columns);
  return Array.from({ length: stops }, (_, index) => {
    const row = Math.floor(index / columns);
    const step = index % columns;
    const column = row % 2 === 0 ? step : columns - 1 - step;
    const wave = index % 2 === 0 ? 0.06 : -0.06;
    return {
      x: ((column + 0.5) / columns) * 100,
      y: ((row + 0.34 + wave) / rows) * 100,
    };
  });
}

/** The stretch of road from one stop to the next, as an SVG path. */
export function roadBetween(from: Spot, to: Spot): string {
  const point = (x: number, y: number) =>
    `${Math.round(x * 100) / 100} ${Math.round(y * 100) / 100}`;
  if (Math.abs(from.x - to.x) < 1) {
    // The turn at the end of a row swings out toward the edge.
    const out = from.x > 50 ? 13 : -13;
    return `M${point(from.x, from.y)}C${point(from.x + out, from.y)} ${point(to.x + out, to.y)} ${point(to.x, to.y)}`;
  }
  const middle = (from.x + to.x) / 2;
  return `M${point(from.x, from.y)}C${point(middle, from.y)} ${point(middle, to.y)} ${point(to.x, to.y)}`;
}

/** How long the marker takes per stop: a hop each, but never a long wait. */
export function hopTime(stops: number): number {
  return Math.round(Math.max(90, Math.min(220, 1100 / Math.max(stops, 1))));
}
