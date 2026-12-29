import { useSyncExternalStore } from "react";
import { localToday } from "@/components/use-today";
import type { Stamp } from "@/lib/clock";

let takenUp: string | null = null;

function subscribe(onChange: () => void) {
  const look = () => {
    if (document.visibilityState !== "visible") return;
    takenUp = localToday();
    onChange();
  };
  look();
  document.addEventListener("visibilitychange", look);
  return () => document.removeEventListener("visibilitychange", look);
}

/** The same date, for code that runs outside of drawing. */
export const lastTakenUp = () => {
  takenUp ??= localToday();
  return takenUp;
};

/**
 * The date on which the phone was last taken up with this page on it. A page
 * left open in the evening is about the new day in the morning, but it does
 * not turn at midnight while someone is looking at it.
 */
export function useTakenUp(nowOnServer: Stamp | null): string | null {
  return useSyncExternalStore(
    subscribe,
    lastTakenUp,
    () => nowOnServer?.slice(0, 10) ?? null,
  );
}
