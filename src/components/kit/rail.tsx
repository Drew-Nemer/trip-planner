"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { glide } from "@/components/kit/motion/flights";
import { cn } from "@/lib/utils";

/**
 * A row that slides sideways and clicks into place: the days of a trip, a
 * day's looks, the pieces in the tray. It uses the browser's own scrolling,
 * so it feels native on an iPhone and needs no extra package. With a mouse,
 * arrows appear at the ends that still have more.
 *
 * For browsing, not for comparing: things people weigh against each other
 * go in a grid or a table where they can all be seen at once. The first and
 * last items keep clear of the screen's edge, where an iPhone listens for
 * the swipe that goes back.
 */
export function Rail({
  label,
  children,
  className,
}: {
  /** What the row holds, for screen readers: "Days of the trip". */
  label: string;
  /** `RailItem`s. */
  children: ReactNode;
  className?: string;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ before: false, after: false });

  const measure = useCallback(() => {
    const el = track.current;
    if (!el) return;
    setMore({
      before: el.scrollLeft > 4,
      after: el.scrollLeft + el.clientWidth < el.scrollWidth - 4,
    });
  }, []);

  useEffect(() => {
    const el = track.current;
    if (!el) return;
    measure();
    el.addEventListener("scroll", measure, { passive: true });
    const sized = new ResizeObserver(measure);
    sized.observe(el);
    return () => {
      el.removeEventListener("scroll", measure);
      sized.disconnect();
    };
  }, [measure]);

  const slide = (direction: 1 | -1) => {
    const el = track.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * 0.8, behavior: glide() });
  };
  const arrow =
    "press absolute top-1/2 z-10 hidden size-9 -translate-y-1/2 cursor-pointer place-items-center rounded-full border border-glass-border bg-card text-foreground shadow-(--glass-shadow) [@media(hover:hover)]:grid";

  return (
    <div className={cn("relative", className)}>
      <ul
        ref={track}
        aria-label={label}
        className="relative -mx-5 flex snap-x snap-mandatory scroll-px-5 gap-3 overflow-x-auto overscroll-x-contain px-5 py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {children}
      </ul>
      {more.before && (
        <button
          type="button"
          aria-label="Earlier"
          className={cn(arrow, "-left-2")}
          onClick={() => slide(-1)}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      {more.after && (
        <button
          type="button"
          aria-label="More"
          className={cn(arrow, "-right-2")}
          onClick={() => slide(1)}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      )}
    </div>
  );
}

/** One thing in the row. It keeps its own width and clicks to the left edge. */
export function RailItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <li className={cn("shrink-0 snap-start", className)}>{children}</li>;
}
