import { useSyncExternalStore } from "react";

/**
 * Whether the app can reach its server right now. The browser only knows
 * whether the phone is joined to a network, which stays true on one bar or
 * on hotel wifi that answers nothing, so this also asks the server.
 */
let answered = true;
/** Whether the server runs a newer release than the page that is open. */
let outdated = false;
const listeners = new Set<() => void>();

function set(next: boolean, newer = outdated) {
  if (next === answered && newer === outdated) return;
  answered = next;
  outdated = newer;
  for (const notify of listeners) notify();
}

/** How long an answer may take before there is no signal to speak of. */
const PATIENCE_MS = 4000;
/** The same once an answer has come, but late: then the line is only slow. */
const SLOW_PATIENCE_MS = 12_000;
const LATE_MS = 1500;
let patience = PATIENCE_MS;

/** Asks the server for the smallest thing it has. Never throws. */
export async function checkConnection(): Promise<boolean> {
  let ok = false;
  let newer = outdated;
  if (navigator.onLine) {
    const askedAt = Date.now();
    try {
      const reply = await fetch("/sw.js", {
        method: "HEAD",
        cache: "no-store",
        priority: "high",
        signal: AbortSignal.timeout(patience),
      });
      ok = reply.ok;
      const isLate = Date.now() - askedAt > LATE_MS;
      patience = isLate ? SLOW_PATIENCE_MS : PATIENCE_MS;
      const running = reply.headers.get("X-App-Version");
      if (running) newer = running !== process.env.NEXT_PUBLIC_APP_VERSION;
    } catch {
      // No answer in time.
    }
  }
  set(ok, newer);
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

/** Whether the last thing asked was answered, to ask once. */
export const isConnected = () => answered && navigator.onLine;

export function useConnected(): boolean {
  return useSyncExternalStore(subscribe, isConnected, () => true);
}

/** Whether a newer release is waiting. Known after the next check. */
export function useOutdated(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => outdated,
    () => false,
  );
}

/** The same, to ask once instead of following it. */
export const isOutdated = () => outdated;
