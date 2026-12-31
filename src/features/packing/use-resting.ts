"use client";

import {
  type PointerEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { flushSync } from "react-dom";
import type { PackingItem } from "@/lib/database.types";
import {
  asItLay,
  BARE_MS,
  type Laid,
  MOVED_MS,
  NONE,
  RESTS_MS,
  wasThere,
  withResting,
} from "./resting";
import { useTap } from "./room/use-tap";
import { nameKey } from "./words";

/** What is tapped to pack a thing, and lies elsewhere once others have left. */
const MOVES =
  "[data-thing], label:has([type=checkbox]), [data-last-look] button, [data-tray] button";
const NOTHING: ReadonlySet<string> = new Set();

/** Whether the shelf of the open bag shows only the places of what went in. */
function isShelfBare(): boolean {
  const shelf = document.querySelector("[data-gap]")?.closest("section");
  if (!shelf) return false;
  const { left, right, top, bottom } = shelf.getBoundingClientRect();
  return ![...shelf.querySelectorAll("[data-thing]")].some((thing) => {
    const at = thing.getBoundingClientRect();
    const x = (at.left + at.right) / 2;
    const y = (at.top + at.bottom) / 2;
    return x > left && x < right && y > top && y < bottom;
  });
}

/**
 * Keeps a thing where it lies for a moment after its tick. Would it leave at
 * once, the others slid up, and the next of several quick taps packed a thing
 * she never meant. Everything goes to its new place together, a moment after
 * the last touch.
 */
export function useResting() {
  const [resting, setResting] = useState(NONE);
  const [coming, setComing] = useState(NOTHING);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** When things went to their new places, and where all of them lay before. */
  const moved = useRef({
    at: Number.NEGATIVE_INFINITY,
    laid: [] as Laid<Element>[],
  });
  const tap = useTap();
  /** Counts the moment from now, if anything rests. */
  const touched = useCallback(() => {
    if (timer.current === undefined) return;
    clearTimeout(timer.current);
    const tidy = () => {
      timer.current = undefined;
      const laid = [...document.querySelectorAll(MOVES)].map((row) => ({
        row,
        at: row.getBoundingClientRect(),
      }));
      // With a keyboard, the one it is on may leave now.
      tap(() =>
        flushSync(() => {
          setResting(NONE);
          setComing(NOTHING);
        }),
      );
      moved.current = { at: performance.now(), laid };
    };
    timer.current = setTimeout(() => {
      // No next thing is in sight there, so no tap can be meant for one.
      if (isShelfBare()) tidy();
      else timer.current = setTimeout(tidy, RESTS_MS - BARE_MS);
    }, BARE_MS);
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
  /**
   * This is being added from below the things. It joins them with all the
   * rest, or they would push down what she is tapping.
   */
  const comes = useCallback(
    (name: string) => {
      setComing((now) => new Set(now).add(nameKey(name)));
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
   * Whether a thing came to lie under this finger only a moment ago: then the
   * tap can be meant for what lay there before. What stayed where it was is
   * what she aimed at. A busy phone hears of a tap later than it was made.
   */
  const justCame = useCallback((tap: PointerEvent) => {
    const row = tap.target instanceof Element && tap.target.closest(MOVES);
    const { at, laid } = moved.current;
    const madeAt = Math.min(tap.timeStamp, performance.now());
    if (!row || madeAt - at >= MOVED_MS) return false;
    return !wasThere(laid, row, { x: tap.clientX, y: tap.clientY });
  }, []);
  const lay = useCallback(
    (item: PackingItem) => asItLay(item, resting),
    [resting],
  );
  return {
    asItLay: lay,
    isResting: resting !== NONE,
    rest,
    coming,
    comes,
    touched,
    justCame,
  };
}
