import {
  type RefObject,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Long enough without a movement to call it still, where no event says so. */
const STILL_MS = 140;

/**
 * Turning from one day to the next. The days lie side by side in a box that
 * scrolls, so a finger moves them the way it moves anything else on the
 * device, and the browser stops at each one. `move` is told where the box is
 * at every step, counted in days, to move the rest of the world with it.
 */
export function useDays({
  count,
  opensOn,
  holds,
  calm,
  move,
}: {
  count: number;
  opensOn: number;
  /** Something lies over the day in view: it stays until that is done. */
  holds: boolean;
  /** Turns the page at once instead of sliding there. */
  calm: boolean;
  move: (at: number, column: number) => void;
}): {
  days: RefObject<HTMLDivElement | null>;
  /** The day in view, or the first of them. It changes half way. */
  at: number;
  awake: boolean;
  /** The day it last came to rest on: while turning, the one before. */
  restsOn: number;
  goTo: (index: number) => void;
} {
  const days = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(opensOn);
  const [awake, setAwake] = useState(false);
  const [restsOn, setRestsOn] = useState(opensOn);
  const now = useRef(opensOn);
  const tell = useRef(move);
  useBrowserLayoutEffect(() => {
    tell.current = move;
  });

  const read = useCallback(() => {
    const box = days.current;
    if (!box) return;
    const column = box.scrollWidth / count;
    const place = column ? box.scrollLeft / column : 0;
    tell.current(place, column);
    const day = Math.max(0, Math.min(count - 1, Math.round(place)));
    if (day !== now.current) {
      now.current = day;
      setAt(day);
    }
  }, [count]);

  const jumpTo = useCallback(
    (index: number) => {
      const box = days.current;
      if (!box) return;
      box.scrollTo({
        left: (box.scrollWidth / count) * index,
        behavior: "instant",
      });
      read();
    },
    [count, read],
  );

  // Wakes up on the day the server drew.
  useBrowserLayoutEffect(() => {
    setAwake(true);
  }, []);
  useBrowserLayoutEffect(() => {
    if (awake) jumpTo(now.current);
  }, [awake, jumpTo]);
  // Another day was asked for: today, once the phone has said which that is or
  // a night has passed, or the day the calendar was left on.
  useBrowserLayoutEffect(() => {
    if (awake && !holds && opensOn !== now.current) jumpTo(opensOn);
  }, [awake, holds, opensOn, jumpTo]);

  useEffect(() => {
    const box = days.current;
    if (!box) return;
    let frame = 0;
    let rest: ReturnType<typeof setTimeout>;
    const moved = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(read);
      clearTimeout(rest);
      rest = setTimeout(() => setRestsOn(now.current), STILL_MS);
    };
    // Turning the phone over changes a day's width, not the day.
    const resized = new ResizeObserver(() => jumpTo(now.current));
    box.addEventListener("scroll", moved, { passive: true });
    resized.observe(box);
    return () => {
      box.removeEventListener("scroll", moved);
      resized.disconnect();
      cancelAnimationFrame(frame);
      clearTimeout(rest);
    };
  }, [read, jumpTo]);

  const goTo = useCallback(
    (index: number) => {
      const box = days.current;
      if (!box) return;
      const day = Math.max(0, Math.min(count - 1, index));
      if (calm) jumpTo(day);
      else
        box.scrollTo({
          left: (box.scrollWidth / count) * day,
          behavior: "smooth",
        });
    },
    [calm, count, jumpTo],
  );

  return { days, at, awake, restsOn, goTo };
}
