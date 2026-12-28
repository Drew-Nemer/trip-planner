"use client";

import { Check } from "lucide-react";
import { type ReactNode, useLayoutEffect, useRef } from "react";
import { cn } from "@/lib/utils";
import { trailDrawn } from "./logic";
import styles from "./motion.module.css";

/**
 * A line down the day that draws itself as you scroll, with a dot at every
 * stop: teal up to now, plain after. Put `TrailStop`s in it.
 *
 * The line is only decoration. What is past and what is now is also said to
 * screen readers by each stop.
 */
export function Trail({
  children,
  label,
  className,
}: {
  children: ReactNode;
  /** What the list is, for screen readers: "Saturday". */
  label?: string;
  className?: string;
}) {
  const trail = useRef<HTMLOListElement>(null);

  useLayoutEffect(() => {
    const element = trail.current;
    if (!element) return;
    let frame = 0;
    const draw = () => {
      frame = 0;
      const { top, height } = element.getBoundingClientRect();
      const page = document.documentElement;
      const drawn = trailDrawn(
        top,
        height,
        window.innerHeight,
        page.scrollHeight - window.innerHeight - window.scrollY,
      );
      element.style.setProperty("--drawn", drawn.toFixed(4));
    };
    const soon = () => {
      frame ||= requestAnimationFrame(draw);
    };
    const measure = () => {
      const now = element.querySelector<HTMLElement>("[data-state='now']");
      const last = element.querySelector<HTMLElement>(
        "[data-state='past']:last-child",
      );
      const reached = now?.offsetTop ?? (last ? element.offsetHeight : 0);
      element.style.setProperty("--now", `${reached}px`);
      draw();
    };
    measure();
    // Rows open and close, so the day's length is not fixed.
    const sizes = new ResizeObserver(measure);
    sizes.observe(element);
    const states = new MutationObserver(measure);
    states.observe(element, {
      attributes: true,
      attributeFilter: ["data-state"],
      childList: true,
      subtree: true,
    });
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    return () => {
      cancelAnimationFrame(frame);
      sizes.disconnect();
      states.disconnect();
      window.removeEventListener("scroll", soon);
      window.removeEventListener("resize", soon);
    };
  }, []);

  return (
    <ol ref={trail} aria-label={label} className={cn(styles.trail, className)}>
      <li role="presentation" className={styles.trailWindow}>
        <span className={styles.trailLine} />
      </li>
      {children}
    </ol>
  );
}

/** One stop on the trail. Whatever it shows goes inside. */
export function TrailStop({
  state = "next",
  children,
  className,
}: {
  /** Whether it has been, is happening, or is still to come. */
  state?: "past" | "now" | "next";
  children: ReactNode;
  className?: string;
}) {
  return (
    <li
      className={cn(styles.trailStop, className)}
      data-state={state}
      aria-current={state === "now" ? "time" : undefined}
    >
      <span className={styles.trailDot}>
        {state === "past" && (
          <>
            <Check className="size-3" strokeWidth={4} aria-hidden />
            <span className="sr-only">Done: </span>
          </>
        )}
      </span>
      {children}
    </li>
  );
}
