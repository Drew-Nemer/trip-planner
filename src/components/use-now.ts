"use client";

import { useMemo, useSyncExternalStore } from "react";

const TICK_MS = 15_000;

/** This device's date and time to the minute: "2027-01-02T14:05". */
function localStamp(): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}T${pad(now.getHours())}:${pad(now.getMinutes())}`;
}

function subscribe(onChange: () => void) {
  const timer = setInterval(onChange, TICK_MS);
  // A phone taken out of a pocket should not show the time it was put away.
  document.addEventListener("visibilitychange", onChange);
  return () => {
    clearInterval(timer);
    document.removeEventListener("visibilitychange", onChange);
  };
}

export type Now = {
  /** "2027-01-02" */
  today: string;
  /** Minutes since midnight. */
  minutes: number;
};

/**
 * The date and time on this device, kept current to the minute, or null
 * while rendering on the server, which does not know the traveller's clock.
 */
export function useNow(): Now | null {
  const stamp = useSyncExternalStore(subscribe, localStamp, () => null);
  return useMemo(
    () =>
      stamp
        ? {
            today: stamp.slice(0, 10),
            minutes:
              Number(stamp.slice(11, 13)) * 60 + Number(stamp.slice(14, 16)),
          }
        : null,
    [stamp],
  );
}
