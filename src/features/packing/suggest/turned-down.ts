import { useCallback, useMemo, useSyncExternalStore } from "react";

/**
 * Remembers on this device which suggestions were turned down, for one trip
 * and one person at a time. Nothing is saved with the trip: the worst that can
 * happen is that another phone offers a thing once more.
 */

type Store = Pick<Storage, "getItem" | "setItem">;

const keyFor = (tripId: string) => `packing-turned-down-${tripId}`;
const NOBODY = "shared";

type Kept = Record<string, string[]>;

export function readTurnedDown(raw: string | null, who: string | null) {
  return parse(raw)[who ?? NOBODY] ?? [];
}

function parse(raw: string | null): Kept {
  try {
    const kept: unknown = JSON.parse(raw ?? "{}");
    if (typeof kept !== "object" || kept === null) return {};
    return Object.fromEntries(
      Object.entries(kept).map(([who, names]) => [
        who,
        Array.isArray(names)
          ? names.filter((name): name is string => typeof name === "string")
          : [],
      ]),
    );
  } catch {
    // A value that was changed by hand: start afresh.
    return {};
  }
}

/** Keeps a name away from someone for this trip, or lets it come back. */
export function setTurnedDown(
  store: Store,
  tripId: string,
  who: string | null,
  name: string,
  isDown: boolean,
): void {
  const kept = parse(store.getItem(keyFor(tripId)));
  const others = (kept[who ?? NOBODY] ?? []).filter((one) => one !== name);
  kept[who ?? NOBODY] = isDown ? [...others, name] : others;
  store.setItem(keyFor(tripId), JSON.stringify(kept));
}

const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function stored(tripId: string): string | null {
  try {
    return localStorage.getItem(keyFor(tripId));
  } catch {
    // Storage can be switched off.
    return null;
  }
}

/** What this person turned down for this trip, and a way to change it. */
export function useTurnedDown(tripId: string, who: string | null) {
  const raw = useSyncExternalStore(
    subscribe,
    () => stored(tripId),
    () => null,
  );
  const names = useMemo(() => readTurnedDown(raw, who), [raw, who]);
  const turn = useCallback(
    (name: string, isDown: boolean) => {
      try {
        setTurnedDown(localStorage, tripId, who, name, isDown);
      } catch {
        // Nowhere to keep it: it is simply offered again.
      }
      for (const listener of listeners) listener();
    },
    [tripId, who],
  );
  return { names, turn };
}
