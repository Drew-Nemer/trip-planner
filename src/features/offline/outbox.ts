import {
  type Box,
  type BoxAnswer,
  type BoxMessage,
  inOrder,
  MOST_KEPT,
  putting,
  readBox,
  settled,
  stillOfUse,
  type Waiting,
  waitingIn,
  without,
} from "./box";
import { TICKS_SENT } from "./tick-store";

const SEND_MS = 15_000;
/** The browser finishes a message this small even when the page is closed. */
const SMALL = 60_000;

export type Outbox<Value> = {
  /** What is kept of a household, the same object until it changes. */
  of: (spaceKey: string) => Box<Value>;
  none: () => Box<Value>;
  follow: (notify: () => void) => () => void;
  /** Keeps some things by key, and sends them on without waiting for it. */
  put: (spaceKey: string, values: Record<string, Value>) => void;
  /** Sends what waits, and answers whether nothing is left. Never throws. */
  send: (spaceKey: string) => Promise<boolean>;
  /** The households something still waits for, and where that is stored. */
  waiting: () => { spaceKey: string; storedAt: string }[];
};

/**
 * Keeps one kind of thing done on this phone in the browser's own storage, one
 * box for each household, and sends it to that household's `path` whenever
 * there is signal. So it outlasts a closed app, and a second household opened
 * on this phone never sees it.
 */
export function outbox<Value>({
  name,
  path,
  isValue,
}: {
  /** What the browser's storage calls it. */
  name: string;
  /** Takes a `BoxMessage` and answers with a `BoxAnswer`. */
  path: string;
  isValue: (value: unknown) => value is Value;
}): Outbox<Value> {
  const NONE: Box<Value> = {};
  /** What each box was read from, to read it only when it changed. */
  const read = new Map<string, { text: string | null; box: Box<Value> }>();
  /** Where the boxes live when the browser won't store anything. */
  const unstored = new Map<string, string>();
  const listeners = new Set<() => void>();
  const sending = new Map<string, Promise<boolean>>();
  const at = (spaceKey: string) => `${name}-${spaceKey}`;

  function stored(key: string): string | null {
    if (unstored.has(key)) return unstored.get(key) ?? null;
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function of(spaceKey: string): Box<Value> {
    const text = stored(at(spaceKey));
    const known = read.get(spaceKey);
    if (known && known.text === text) return known.box;
    const box = text ? readBox(text, isValue) : NONE;
    read.set(spaceKey, { text, box });
    return box;
  }

  function keep(spaceKey: string, box: Box<Value>) {
    const key = at(spaceKey);
    const text = JSON.stringify(stillOfUse(box, Date.now()));
    try {
      localStorage.setItem(key, text);
      unstored.delete(key);
    } catch {
      // Full, or refused in a private window. It lasts as long as the page.
      unstored.set(key, text);
    }
    for (const notify of listeners) notify();
  }

  /**
   * Sends one lot. True when that settled it: the app has it, or will never
   * take it. False when nobody answered and it has to wait.
   */
  async function sendSome(spaceKey: string, some: Waiting<Value>) {
    const sentAt = Date.now();
    const message: BoxMessage<Value> = {
      sentAt,
      kept: some.map(([, { value, at }]) => ({ value, at })),
    };
    const body = JSON.stringify(message);
    const reply = await fetch(`/s/${spaceKey}/${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: body.length < SMALL,
      signal: AbortSignal.timeout(SEND_MS),
    }).finally(() => {
      const box = of(spaceKey);
      const isSame = some.every(([key, { at }]) => box[key]?.at === at);
      if (!isSame) keep(spaceKey, inOrder(box, some, Date.now() - sentAt));
    });
    // A hotel's own sign-in page answers too, and it isn't this.
    const answer: Partial<BoxAnswer & { refused: boolean }> =
      await reply.json();
    const { saved } = answer;
    if (reply.ok && typeof saved === "string") {
      keep(spaceKey, settled(of(spaceKey), some, { saved }));
      return true;
    }
    if (reply.status === 400 && answer.refused) {
      keep(spaceKey, without(of(spaceKey), some));
      return true;
    }
    return false;
  }

  async function sendAll(spaceKey: string) {
    let sent = false;
    // What was done in one go leaves together.
    await Promise.resolve();
    try {
      for (;;) {
        const some = waitingIn(of(spaceKey)).slice(0, MOST_KEPT);
        if (some.length === 0) return true;
        if (!(await sendSome(spaceKey, some))) return false;
        sent = true;
      }
    } catch {
      return false;
    } finally {
      sending.delete(spaceKey);
      if (sent) window.dispatchEvent(new Event(TICKS_SENT));
    }
  }

  /** One message at a time, with what is done meanwhile in the next one. */
  function send(spaceKey: string): Promise<boolean> {
    const already = sending.get(spaceKey);
    if (already) return already;
    const now = sendAll(spaceKey);
    sending.set(spaceKey, now);
    return now;
  }

  return {
    of,
    none: () => NONE,
    follow(notify) {
      listeners.add(notify);
      // The same household open in a second tab.
      window.addEventListener("storage", notify);
      return () => {
        listeners.delete(notify);
        window.removeEventListener("storage", notify);
      };
    },
    put(spaceKey, values) {
      if (Object.keys(values).length === 0) return;
      keep(spaceKey, putting(of(spaceKey), values, Date.now()));
      void send(spaceKey);
    },
    send,
    waiting() {
      let keys: string[] = [];
      try {
        keys = Object.keys(localStorage);
      } catch {
        // This browser stores nothing, so nothing waits for a next time.
      }
      return keys
        .filter((key) => key.startsWith(at("")))
        .map((storedAt) => ({
          spaceKey: storedAt.slice(at("").length),
          storedAt,
        }))
        .filter(({ spaceKey }) => waitingIn(of(spaceKey)).length > 0);
    },
  };
}
