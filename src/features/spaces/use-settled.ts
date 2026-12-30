import { useCallback, useEffect, useRef } from "react";

/** How long something rests before its place is saved. */
const SETTLED_MS = 400;

/**
 * Holds back a save while a value is still moving. It runs once the value
 * has rested, or at once when `now` is called or the panel closes.
 */
export function useSettled(save: () => void) {
  const latest = useRef(save);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => {
    latest.current = save;
  });
  const cancel = useCallback(() => {
    const waiting = timer.current !== undefined;
    clearTimeout(timer.current);
    timer.current = undefined;
    return waiting;
  }, []);
  const now = useCallback(() => {
    if (cancel()) latest.current();
  }, [cancel]);
  const soon = useCallback(() => {
    cancel();
    timer.current = setTimeout(now, SETTLED_MS);
  }, [cancel, now]);
  useEffect(() => now, [now]);
  return { soon, now, cancel };
}
