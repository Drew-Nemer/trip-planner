import { LEGS, type Leg } from "@/features/packing/leg";

/**
 * A tick made on this phone. It is kept here first and sent to the app
 * behind it, so ticking works the same with signal and without.
 */
export type Tick = {
  itemId: string;
  leg: Leg;
  packed: boolean;
  /** When it was made, in milliseconds by this phone's own clock. */
  at: number;
  /** Once the app has it: when it was made, by the app's clock. */
  sent?: string;
};

/** The newest tick of each thing, by `tickKey`. */
export type Ticks = Readonly<Record<string, Tick>>;

export const tickKey = ({ leg, itemId }: Pick<Tick, "leg" | "itemId">) =>
  `${leg}:${itemId}`;

/** Most ticks in one message. More than this go in the next one. */
export const MOST_TICKS = 500;

/** What the phone sends. `sentAt` is by the same clock as each `at`. */
export type TickMessage = {
  sentAt: number;
  ticks: Pick<Tick, "itemId" | "leg" | "packed" | "at">[];
};

/** What the app answers: how far its clock is ahead of the phone's. */
export type TickAnswer = { ahead: number };

/** When a tick was made by the app's clock, and never later than it came in. */
export const madeAt = (at: number, ahead: number, now = Infinity) =>
  new Date(Math.min(at + ahead, now)).toISOString();

export const waitingIn = (ticks: Ticks): Tick[] =>
  Object.values(ticks).filter((tick) => !tick.sent);

/** The ticks with some things ticked, or unticked, just now. */
export function ticking(
  ticks: Ticks,
  { itemIds, leg, packed }: { itemIds: string[]; leg: Leg; packed: boolean },
  now: number,
): Ticks {
  const next = { ...ticks };
  for (const itemId of itemIds) {
    const key = tickKey({ leg, itemId });
    // Ticked twice within one millisecond, the second is still the newer.
    const at = Math.max(now, (ticks[key]?.at ?? 0) + 1);
    next[key] = { itemId, leg, packed, at };
  }
  return next;
}

/** The ticks once the app has these. One changed since then still waits. */
export function withSent(ticks: Ticks, sent: Tick[], ahead: number): Ticks {
  const next = { ...ticks };
  for (const tick of sent) {
    const key = tickKey(tick);
    if (next[key]?.at === tick.at) {
      next[key] = { ...next[key], sent: madeAt(tick.at, ahead) };
    }
  }
  return next;
}

/**
 * The ticks after a message with some of them, whatever became of it. One that
 * took three seconds makes the app's clock look three seconds further ahead,
 * so what it brought may count from that much later. A thing ticked again
 * meanwhile counts from later still, or the app would take it for the older.
 */
export function inOrder(ticks: Ticks, sent: Tick[], took: number): Ticks {
  const next = { ...ticks };
  for (const { at, ...tick } of sent) {
    const key = tickKey(tick);
    const now = next[key];
    if (!now || now.at === at) continue;
    next[key] = { ...now, at: Math.max(now.at, at + took + 1) };
  }
  return next;
}

/** The ticks without these, unless they were changed since. */
export function without(ticks: Ticks, some: Tick[]): Ticks {
  const gone = new Map(some.map((tick) => [tickKey(tick), tick.at]));
  return Object.fromEntries(
    Object.entries(ticks).filter(([key, { at }]) => gone.get(key) !== at),
  );
}

/**
 * How long a tick the app has is still kept here. Until then a page saved
 * before the tick shows it as it was made.
 */
const KEPT_MS = 14 * 24 * 60 * 60 * 1000;

export const stillOfUse = (ticks: Ticks, now: number): Ticks =>
  Object.fromEntries(
    Object.entries(ticks).filter(([, { sent, at }]) => {
      return !sent || now - at < KEPT_MS;
    }),
  );

/** A thing with its tick, and when that last changed. */
type Ticked = {
  id: string;
  packed: boolean;
  packed_at?: string | null;
  home_at?: string | null;
};

/**
 * Things as they are on this phone: as the page has them, with the ticks made
 * here over them. A tick that is still waiting always shows. One the app has
 * shows until the page is newer than it, because the page may be a saved copy
 * and because someone else may have changed the same thing since.
 */
export function withTicks<Item extends Ticked>(
  items: Item[],
  ticks: Ticks,
  leg: Leg,
): Item[] {
  if (Object.keys(ticks).length === 0) return items;
  const when = leg === "home" ? "home_at" : "packed_at";
  return items.map((item) => {
    const tick = ticks[tickKey({ leg, itemId: item.id })];
    if (!tick) return item;
    const changed = item[when];
    if (tick.sent && changed && Date.parse(changed) >= Date.parse(tick.sent)) {
      return item;
    }
    return {
      ...item,
      packed: tick.packed,
      [when]: tick.sent ?? new Date(tick.at).toISOString(),
    };
  });
}

/** What is still to pack on this phone, for a count that stands by itself. */
export const stillToPack = <Item extends Ticked>(
  items: Item[],
  ticks: Ticks,
  leg: Leg,
): Item[] => withTicks(items, ticks, leg).filter(({ packed }) => !packed);

/** Reads what the phone kept. Anything it can't make sense of is left out. */
export function readTicks(text: string | null): Ticks {
  if (!text) return {};
  try {
    return Object.fromEntries(
      Object.values(JSON.parse(text) as Record<string, Partial<Tick>>)
        .filter(isTick)
        .map((tick) => [tickKey(tick), tick]),
    );
  } catch {
    return {};
  }
}

const isTick = (tick: Partial<Tick> | null): tick is Tick =>
  typeof tick?.itemId === "string" &&
  LEGS.some((leg) => leg === tick.leg) &&
  typeof tick.packed === "boolean" &&
  Number.isFinite(tick.at) &&
  (tick.sent === undefined || Number.isFinite(Date.parse(tick.sent)));
