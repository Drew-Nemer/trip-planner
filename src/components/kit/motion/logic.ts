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

/**
 * How far a piece has to go to count as carried. A finger is never quite
 * still, so one that goes less far has only held it.
 */
const CARRIES = 12;

/** Whether a piece picked up at `from` has gone anywhere by now. */
export function hasGone(
  from: { x: number; y: number },
  at: { x: number; y: number },
): boolean {
  return Math.hypot(at.x - from.x, at.y - from.y) >= CARRIES;
}

/** How far a slide toward a place has to go to count as putting it there. */
export const SLIDE = 36;
/** How straight it has to point there: within about 40 degrees. */
const SLIDE_AIM = Math.cos((40 * Math.PI) / 180);

/**
 * Where a piece lands when it is let go at `at`, having been picked up at
 * `from`: on the box under it, or else on a box that draws it in when a short
 * slide pointed there. So a thing on the shelf is flicked up into the bag
 * above it, without carrying it all the way.
 */
export function landsOn<T extends { box: Box; draws?: boolean }>(
  boxes: T[],
  from: { x: number; y: number },
  at: { x: number; y: number },
  within = 0,
): T | null {
  const on = dropBox(boxes, at.x, at.y, within);
  if (on) return on;
  const by = { x: at.x - from.x, y: at.y - from.y };
  const far = Math.hypot(by.x, by.y);
  if (far < SLIDE) return null;
  let best: T | null = null;
  let aim = SLIDE_AIM;
  for (const each of boxes) {
    if (!each.draws) continue;
    const { left, top, right, bottom } = each.box;
    const to = {
      x: Math.min(Math.max(from.x, left), right) - from.x,
      y: Math.min(Math.max(from.y, top), bottom) - from.y,
    };
    const away = Math.hypot(to.x, to.y);
    // Picked up on that very place, there is no direction toward it.
    if (away === 0) continue;
    const straight = (by.x * to.x + by.y * to.y) / (far * away);
    if (straight >= aim) {
      best = each;
      aim = straight;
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

// ── Swiping a whole page to the one before or after ───────────────────────

/** Before this, nobody can tell a swipe from a tap or a scroll. */
const PAGE_DECIDES = 12;
/** This much more sideways than up or down: within about 30 degrees. */
const PAGE_STRAIGHT = 1.75;

/**
 * What the first movement of a finger on a page means. Stricter than on a
 * row, since a page is mostly scrolled. `isHeld` is whether the finger has
 * rested long enough on something to pick it up.
 */
export function pageSwipeStart(
  dx: number,
  dy: number,
  isHeld: boolean,
): "wait" | "swipe" | "scroll" {
  if (isHeld) return "scroll";
  if (Math.hypot(dx, dy) < PAGE_DECIDES) return "wait";
  return Math.abs(dx) > Math.abs(dy) * PAGE_STRAIGHT ? "swipe" : "scroll";
}

/** The most a page gives way towards a side with nothing there. */
const PAGE_GIVES = 44;

/**
 * How far a page goes along with a finger that has gone `dx` sideways: all
 * the way when there is something at that side, and only a little when not.
 */
export function pageGoes(dx: number, width: number, hasNext: boolean): number {
  const far = Math.min(Math.abs(dx), width);
  return (
    Math.sign(dx) * (hasNext ? far : PAGE_GIVES * (1 - Math.exp(-far / 160)))
  );
}

/** This share of the screen turns the page, however slowly. */
const PAGE_FAR = 0.3;
/** So does a flick: this far, at this many pixels a millisecond. */
const PAGE_FLICK = { far: 64, speed: 0.6 };

/** A finger that comes back this far has thought better of it. */
const PAGE_BACK = 32;

/**
 * Whether letting go turns the page. `most` is the furthest the finger has
 * been to that side, and `speed` that of its last moment, in pixels a
 * millisecond, both with a sign as `dx`.
 */
export function pageSwipeDone(
  { dx, most, speed }: { dx: number; most: number; speed: number },
  width: number,
): boolean {
  const far = Math.abs(dx);
  const fast = speed * Math.sign(dx);
  if (fast < -0.1 || Math.abs(most) - far > PAGE_BACK) return false;
  return (
    far >= width * PAGE_FAR ||
    (far >= PAGE_FLICK.far && fast >= PAGE_FLICK.speed)
  );
}

// ── Moving a row within a list or to another ──────────────────────────────

/**
 * How many pixels to scroll this frame for a piece held at `at` between two
 * edges: nothing in the middle, faster the nearer it is to an edge.
 */
export function edgePush(
  at: number,
  start: number,
  end: number,
  zone: number,
): number {
  if (end - start < zone * 3) return 0;
  const into = Math.min(0, at - start - zone) || Math.max(0, at - end + zone);
  return Math.round(Math.max(-1, Math.min(1, into / zone)) * 14);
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
 * Where a row dropped before place `slot` of a list ends up, counting without
 * the row itself, or null when that is where it already is. In a list that
 * keeps its own order (a day sorted by time) only changing lists counts.
 */
export function placeForSlot<T extends { id: string }>(
  lists: (Lists<T>[number] & { sorted?: boolean })[],
  rowId: string,
  listId: string,
  slot: number,
): Place | null {
  const from = placeOf(lists, rowId);
  const list = lists.find((each) => each.id === listId);
  if (!from || !list) return null;
  if (from.list !== listId) return { list: listId, index: slot };
  if (list.sorted) return null;
  const index = slot > from.index ? slot - 1 : slot;
  return index === from.index ? null : { list: listId, index };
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
