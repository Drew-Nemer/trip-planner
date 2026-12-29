"use client";

import {
  type CSSProperties,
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
  const width = useRef(64);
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
      scroller.current?.scrollTo({
        left: at * width.current,
        behavior: how,
      }),
  }));

  const startsAt = useRef(startAt);
  useLayoutEffect(() => {
    const box = scroller.current;
    const tile = box?.querySelector<HTMLElement>("[data-cell]");
    if (!box || !tile) return;
    width.current = tile.offsetWidth;
    box.scrollLeft = startsAt.current * width.current;
    lean(startsAt.current);
  }, [lean]);

  useEffect(() => {
    const box = scroller.current;
    if (!box) return;
    let frame = 0;
    const moved = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const at = box.scrollLeft / width.current;
        lean(at);
        onSlide(at);
      });
    };
    box.addEventListener("scroll", moved, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      box.removeEventListener("scroll", moved);
    };
  }, [lean, onSlide]);

  return (
    <section
      aria-label="Through the trip"
      data-tour="path-strip"
      className={cn(frost("bar"), styles.strip, className)}
    >
      <div ref={scroller} className={styles.rail}>
        <div className={styles.film}>
          {now !== null && (
            <span
              aria-hidden
              className={styles.now}
              style={{ "--at": now } as CSSProperties}
            >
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
