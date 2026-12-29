import { useEffect, useState } from "react";

/** Longer than a save takes on an ordinary line, which needs no word. */
export const SLOW_MS = 2000;

/** Whether something has been true for a while. */
export function useLasting(now: boolean, ms: number): boolean {
  const [lasted, setLasted] = useState(false);
  if (lasted && !now) setLasted(false);
  useEffect(() => {
    if (!now) return;
    const timer = setTimeout(() => setLasted(true), ms);
    return () => clearTimeout(timer);
  }, [now, ms]);
  return lasted && now;
}
