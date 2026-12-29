/**
 * Remembers on this device what the guide has already shown, so nothing is
 * offered twice. It is kept per device on purpose: no account is needed, and
 * a phone and a computer lay the app out differently enough that seeing the
 * offer once on each does no harm.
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
    // Nowhere to keep it. The worst case is one more offer next time.
  }
}
