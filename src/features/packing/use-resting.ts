"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { PackingItem } from "@/lib/database.types";
import { asItLay, MOVED_MS, NONE, RESTS_MS, withResting } from "./resting";
import { useTap } from "./room/use-tap";

/**
 * Keeps a thing where it lies for a moment after its tick. Would it leave at
 * once, the others slid up, and the next of several quick taps packed a thing
 * she never meant. Everything goes to its new place together, a moment after
 * the last touch.
 */
export function useResting() {
  const [resting, setResting] = useState(NONE);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const movedAt = useRef(Number.NEGATIVE_INFINITY);
  const tap = useTap();
  /** Counts the moment from now, if anything rests. */
  const touched = useCallback(() => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      timer.current = undefined;
      // With a keyboard, the one it is on may leave now.
      tap(() => flushSync(() => setResting(NONE)));
      movedAt.current = performance.now();
    }, RESTS_MS);
  }, [tap]);
  /** These are being ticked, and lie where they are given. */
  const rest = useCallback(
    (some: PackingItem[]) => {
      setResting((now) => withResting(now, some));
      timer.current ??= setTimeout(() => {});
      touched();
    },
    [touched],
  );
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      timer.current = undefined;
    },
    [],
  );
  /**
   * A tap at that time can be meant for what lay there a moment before. On a
   * phone that was busy it is heard later than it was made.
   */
  const justMoved = useCallback(
    (at: number) => at - movedAt.current < MOVED_MS,
    [],
  );
  const lay = useCallback(
    (item: PackingItem) => asItLay(item, resting),
    [resting],
  );
  return { asItLay: lay, rest, touched, justMoved };
}
