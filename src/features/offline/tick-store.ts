import type { Leg } from "@/features/packing/leg";
import {
  inOrder,
  MOST_TICKS,
  readTicks,
  stillOfUse,
  type TickAnswer,
  type TickMessage,
  type Ticks,
  ticking,
  waitingIn,
  without,
  withSent,
} from "./ticks";

/**
 * The packing ticks made on this phone. They are kept in the browser's own
 * storage, one list for each household, so they outlast a closed app, and a
 * second household opened on this phone never sees them.
 */
const PREFIX = "ticks-";
export const ticksAt = (spaceKey: string) => PREFIX + spaceKey;
const NONE: Ticks = {};

/** Fired on the window when the app has some ticks it didn't have before. */
export const TICKS_SENT = "ticks-sent";

/** What each household's list was read from, to read it only when it changed. */
const read = new Map<string, { text: string | null; ticks: Ticks }>();
/** Where the lists live when the browser won't store anything. */
const unstored = new Map<string, string>();
const listeners = new Set<() => void>();

function stored(name: string): string | null {
  if (unstored.has(name)) return unstored.get(name) ?? null;
  try {
    return localStorage.getItem(name);
  } catch {
    return null;
  }
}

export function ticksOf(spaceKey: string): Ticks {
  const text = stored(ticksAt(spaceKey));
  const known = read.get(spaceKey);
  if (known && known.text === text) return known.ticks;
  const ticks = text ? readTicks(text) : NONE;
  read.set(spaceKey, { text, ticks });
  return ticks;
}
export const noTicks = () => NONE;

function keep(spaceKey: string, ticks: Ticks) {
  const name = ticksAt(spaceKey);
  const text = JSON.stringify(stillOfUse(ticks, Date.now()));
  try {
    localStorage.setItem(name, text);
    unstored.delete(name);
  } catch {
    // Full, or refused in a private window. They last as long as the page.
    unstored.set(name, text);
  }
  for (const notify of listeners) notify();
}

/** The keys of the households with a list of ticks on this phone. */
export function householdsWithTicks(): string[] {
  try {
    return Object.keys(localStorage)
      .filter((name) => name.startsWith(PREFIX))
      .map((name) => name.slice(PREFIX.length));
  } catch {
    return [];
  }
}

export function followTicks(notify: () => void) {
  listeners.add(notify);
  // The same household open in a second tab.
  window.addEventListener("storage", notify);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("storage", notify);
  };
}

/** Ticks things on this phone, and sends that on without waiting for it. */
export function tick(
  spaceKey: string,
  itemIds: string[],
  packed: boolean,
  leg: Leg,
) {
  keep(
    spaceKey,
    ticking(ticksOf(spaceKey), { itemIds, leg, packed }, Date.now()),
  );
  void sendTicks(spaceKey);
}

const SEND_MS = 15_000;
/** The browser finishes a message this small even when the page is closed. */
const SMALL = 60_000;

/**
 * Sends one lot. True when that settled them: the app has them, or will never
 * take them. False when nobody answered and they have to wait.
 */
async function send(spaceKey: string, message: TickMessage): Promise<boolean> {
  const body = JSON.stringify(message);
  const reply = await fetch(`/s/${spaceKey}/ticks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: body.length < SMALL,
    signal: AbortSignal.timeout(SEND_MS),
  }).finally(() => {
    // The app may have them even if its answer never came.
    const took = Date.now() - message.sentAt;
    keep(spaceKey, inOrder(ticksOf(spaceKey), message.ticks, took));
  });
  // A hotel's own sign-in page answers too, and it isn't this.
  const answer: Partial<TickAnswer & { refused: boolean }> = await reply.json();
  if (reply.ok && typeof answer.ahead === "number") {
    keep(spaceKey, withSent(ticksOf(spaceKey), message.ticks, answer.ahead));
    return true;
  }
  if (reply.status === 400 && answer.refused) {
    keep(spaceKey, without(ticksOf(spaceKey), message.ticks));
    return true;
  }
  return false;
}

const sending = new Map<string, Promise<boolean>>();

/**
 * Sends every tick that is waiting, one message at a time, with those made
 * meanwhile in the next one. Never throws: what doesn't get through waits for
 * the next try. Answers whether nothing is left waiting.
 */
export function sendTicks(spaceKey: string): Promise<boolean> {
  const already = sending.get(spaceKey);
  if (already) return already;
  const all = async () => {
    let sent = false;
    // Several ticks made in one go leave together.
    await Promise.resolve();
    try {
      for (;;) {
        const waiting = waitingIn(ticksOf(spaceKey)).slice(0, MOST_TICKS);
        if (waiting.length === 0) return true;
        const ticks = waiting.map(({ itemId, leg, packed, at }) => ({
          itemId,
          leg,
          packed,
          at,
        }));
        if (!(await send(spaceKey, { sentAt: Date.now(), ticks }))) {
          return false;
        }
        sent = true;
      }
    } catch {
      return false;
    } finally {
      sending.delete(spaceKey);
      if (sent) window.dispatchEvent(new Event(TICKS_SENT));
    }
  };
  const now = all();
  sending.set(spaceKey, now);
  return now;
}
