import { useSyncExternalStore } from "react";

/**
 * Whether the app can reach its server right now. The browser only knows
 * whether the phone is joined to a network, which stays true on one bar or
 * on hotel wifi that answers nothing, so this also asks the server.
 */
let answered = true;
const listeners = new Set<() => void>();

function set(next: boolean) {
  if (next === answered) return;
  answered = next;
  for (const notify of listeners) notify();
}

/** Asks the server for the smallest thing it has. Never throws. */
export async function checkConnection(): Promise<boolean> {
  let ok = false;
  if (navigator.onLine) {
    try {
      const reply = await fetch("/sw.js", {
        method: "HEAD",
        cache: "no-store",
        signal: AbortSignal.timeout(4000),
      });
      ok = reply.ok;
    } catch {
      // No answer in time.
    }
  }
  set(ok);
  return ok;
}

function subscribe(notify: () => void) {
  const changed = () => {
    // "Online" only means a network was joined; "offline" is certain.
    if (navigator.onLine) void checkConnection();
    else set(false);
  };
  listeners.add(notify);
  window.addEventListener("online", changed);
  window.addEventListener("offline", changed);
  return () => {
    listeners.delete(notify);
    window.removeEventListener("online", changed);
    window.removeEventListener("offline", changed);
  };
}

export function useConnected(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => answered && navigator.onLine,
    () => true,
  );
}
