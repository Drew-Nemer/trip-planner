/**
 * Remembers on this device which help has already been shown, so nothing is
 * said for longer than it helps. It is kept per device on purpose: no account
 * is needed, and a phone and a computer lay the app out differently enough
 * that seeing something once on each does no harm.
 */

const STORAGE_KEY = "guide-seen";

type Store = Pick<Storage, "getItem" | "setItem">;

function read(store: Store): string[] {
  try {
    const kept: unknown = JSON.parse(store.getItem(STORAGE_KEY) ?? "[]");
    return Array.isArray(kept)
      ? kept.filter((id): id is string => typeof id === "string")
      : [];
  } catch {
    // Private browsing, a full disk or a hand-edited value: start afresh.
    return [];
  }
}

export function hasSeen(id: string, store: Store = localStorage): boolean {
  return read(store).includes(id);
}

export function markSeen(id: string, store: Store = localStorage): void {
  try {
    const seen = read(store);
    if (!seen.includes(id)) {
      store.setItem(STORAGE_KEY, JSON.stringify([...seen, id]));
    }
  } catch {
    // Nowhere to keep it. The worst case is one more time.
  }
}

/** Before the last time a line of help is there. */
const EARLIER = [1, 2];

/** Counts one more time that a line of help was there: after three it is seen. */
export function countShown(id: string, store: Store = localStorage): void {
  const time = EARLIER.find((one) => !hasSeen(`${id} ${one}`, store));
  markSeen(time ? `${id} ${time}` : id, store);
}
