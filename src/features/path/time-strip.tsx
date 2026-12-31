"use client";

import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
} from "react";
import { frost } from "@/components/kit/day";
import { cn } from "@/lib/utils";
import { clamp } from "./hill";
import styles from "./time-strip.module.css";

export type StripItem = {
  id: string;
  /** The plan it is a picture of. */
  planId?: string;
  name: string;
  /** "7:30 PM", under its picture. */
  hour: string | null;
  picture: ReactNode;
  maybe?: boolean;
  over?: boolean;
};
export type StripDay = {
  day: string;
  name: string;
  today?: boolean;
  items: StripItem[];
};

export type StripHandle = {
  /** Slides to a plan, or to between two: 1.5 is halfway to the third. */
  slideTo: (at: number, how?: "smooth" | "instant") => void;
  /**
   * Marks the picture at a point of the screen and says whose it is: the
   * index of its plan, -1 between two, and null away from the strip.
   */
  mark: (point: { x: number; y: number } | null) => number | null;
};

/**
 * The trip as a strip of time to push along with a finger. The picture in the
 * middle is where she is; the ones beside it lean away, like covers in a
 * record box. It scrolls by itself, so it glides and settles the way
 * everything else on the phone does, and only tells where it is.
 */
export function TimeStrip({
  days,
  startAt,
  now,
  onSlide,
  onPick,
  marker,
  handle,
  className,
}: {
  days: StripDay[];
  startAt: number;
  /** Where the clock is, between which two plans. Null when it is not on. */
  now: number | null;
  onSlide: (at: number) => void;
  onPick: (id: string) => void;
  /** Her, small, on the line of the clock. */
  marker?: ReactNode;
  handle: RefObject<StripHandle | null>;
  className?: string;
}) {
  const scroller = useRef<HTMLDivElement>(null);
  const line = useRef<HTMLSpanElement>(null);
  /** How far to scroll for each plan. A day without any takes room as well. */
  const spots = useRef<number[]>([0]);
  const leftOf = useCallback((at: number) => {
    const all = spots.current;
    const place = clamp(at, 0, all.length - 1);
    const from = all[Math.floor(place)];
    return from + (all[Math.ceil(place)] - from) * (place % 1);
  }, []);
  const atOf = useCallback((left: number) => {
    const all = spots.current;
    const after = all.findIndex((spot) => spot >= left);
    if (after === 0) return 0;
    if (after === -1) return all.length - 1;
    const before = all[after - 1];
    return after - 1 + (left - before) / (all[after] - before);
  }, []);
  const lean = useCallback((at: number) => {
    const tiles =
      scroller.current?.querySelectorAll<HTMLElement>("[data-tile]") ?? [];
    for (const [index, tile] of tiles.entries()) {
      const off = clamp(index - at, -1.6, 1.6);
      const near = 1 - Math.min(1, Math.abs(off));
      tile.style.transform = `translateX(${(-off * 2).toFixed(1)}px) scale(${(0.86 + near * 0.18).toFixed(3)}) rotateY(${(-off * 16).toFixed(1)}deg)`;
      tile.toggleAttribute("data-here", near > 0.5);
    }
  }, []);

  useImperativeHandle(handle, () => ({
    slideTo: (at, how = "smooth") =>
      scroller.current?.scrollTo({ left: leftOf(at), behavior: how }),
    mark: (point) => {
      const box = scroller.current;
      const found = point && document.elementFromPoint(point.x, point.y);
      const under = box?.contains(found) ? found : null;
      const cells = [...(box?.querySelectorAll("[data-cell]") ?? [])];
      for (const cell of cells) {
        cell.toggleAttribute("data-under", cell.contains(under));
      }
      return under && cells.findIndex((cell) => cell.contains(under));
    },
  }));

  const measured = days.map(({ items }) => items.length).join();
  // biome-ignore lint/correctness/useExhaustiveDependencies: other plans stand elsewhere
  useLayoutEffect(() => {
    const cells = [
      ...(scroller.current?.querySelectorAll<HTMLElement>("[data-cell]") ?? []),
    ].map((cell) => cell.getBoundingClientRect().left);
    if (cells.length) spots.current = cells.map((left) => left - cells[0]);
  }, [measured]);
  useLayoutEffect(() => {
    if (line.current && now !== null) {
      line.current.style.setProperty("--at", `${leftOf(now)}px`);
    }
  });

  const startsAt = useRef(startAt);
  useLayoutEffect(() => {
    const box = scroller.current;
    if (!box) return;
    box.scrollLeft = leftOf(startsAt.current);
    lean(startsAt.current);
  }, [lean, leftOf]);

  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    let frame = 0;
    const moved = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const at = atOf(box.scrollLeft);
        lean(at);
        onSlide(at);
      });
    };
    box.addEventListener("scroll", moved, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener("scroll", moved);
    };
  }, [lean, onSlide, atOf]);

  return (
    <section
      aria-label="Through the trip"
      data-tour="path-strip"
      // The notice with Undo keeps off it: the next tap goes here.
      data-foot="strip"
      className={cn(frost("bar"), styles.strip, className)}
    >
      <div ref={scroller} className={styles.rail}>
        <div className={styles.film}>
          {now !== null && (
            <span ref={line} aria-hidden className={styles.now}>
              {marker}
            </span>
          )}
          {days.map(({ day, name, today, items }) => (
            <div key={day} className={styles.day}>
              <span
                className={styles.dayName}
                data-today={today ? "" : undefined}
              >
                {name}
              </span>
              <div className="flex">
                {items.map((item) => {
                  return (
                    <button
                      key={item.id}
                      type="button"
                      data-cell
                      data-open-plan={item.planId}
                      className={styles.cell}
                      onClick={() => onPick(item.id)}
                      aria-label={[item.name, name, item.hour]
                        .filter(Boolean)
                        .join(", ")}
                    >
                      <span
                        data-tile
                        className={styles.tile}
                        data-maybe={item.maybe ? "" : undefined}
                        data-over={item.over ? "" : undefined}
                      >
                        {item.picture}
                      </span>
                      <span className={styles.hour}>{item.hour ?? "Any"}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
