"use client";

import type { LucideIcon } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  startTransition,
  useLayoutEffect,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import styles from "./motion.module.css";

export type Segment = {
  value: string;
  label: string;
  /** With an address the choice is a link, so the view is part of the URL. */
  href?: string;
  icon?: LucideIcon;
  /**
   * Show the icon alone, always or only on a phone. The label is still read
   * out and shown as a tip.
   */
  iconOnly?: boolean | "phone";
  /** Links only: Back returns to the view before, instead of skipping it. */
  push?: boolean;
};

/**
 * The view switch: Day, Week, Trip, or List, Calendar, Map. One white thumb
 * on a grey track that slides to the new choice, so it arrives from the side
 * you came from, and stretches a little on the way.
 *
 * Give every option an `href` and the choices are links (the view survives a
 * refresh and the back button). The thumb sets off on the tap, without
 * waiting for the page. Without addresses the choices are buttons that call
 * `onChange`, and the arrow keys move between them.
 */
export function SlidingSegments({
  label,
  options,
  value: current,
  onChange,
  className,
}: {
  /** What is being switched, for screen readers: "Calendar view". */
  label: string;
  options: Segment[];
  value: string;
  onChange?: (value: string) => void;
  className?: string;
}) {
  const track = useRef<HTMLDivElement>(null);
  const [thumb, setThumb] = useState<{ x: number; w: number } | null>(null);
  const [from, setFrom] = useState<"left" | "right" | null>(null);
  const [ready, setReady] = useState(false);
  const lastX = useRef<number | null>(null);
  const links = options.every((option) => option.href !== undefined);
  const router = useRouter();
  // The tapped view, until its page is here or the way there has failed.
  const [value, setTapped] = useOptimistic(current);

  // The thumb sits behind the current choice, whatever width its word has.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new choice or a new set of choices moves the thumb
  useLayoutEffect(() => {
    const box = track.current;
    if (!box) return;
    const measure = () => {
      const on = box.querySelector<HTMLElement>("[data-on]");
      if (!on) return setThumb(null);
      const next = { x: on.offsetLeft, w: on.offsetWidth };
      if (lastX.current !== null && lastX.current !== next.x) {
        setFrom(next.x > lastX.current ? "left" : "right");
      }
      lastX.current = next.x;
      setThumb((now) =>
        now && now.x === next.x && now.w === next.w ? now : next,
      );
    };
    measure();
    // Words change width when the typeface arrives or the screen turns.
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    // The thumb appears in place first, and only then starts to slide.
    const frame = requestAnimationFrame(() => setReady(true));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  }, [value, options.length]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (links) return;
    const at = options.findIndex((option) => option.value === value);
    const step: Record<string, number> = {
      ArrowRight: at + 1,
      ArrowDown: at + 1,
      ArrowLeft: at - 1,
      ArrowUp: at - 1,
      Home: 0,
      End: options.length - 1,
    };
    const to = step[event.key];
    if (to === undefined) return;
    event.preventDefault();
    const next = options[(to + options.length) % options.length];
    onChange?.(next.value);
    track.current
      ?.querySelector<HTMLElement>(`[data-value="${CSS.escape(next.value)}"]`)
      ?.focus();
  }

  const items = options.map((option) => {
    const on = option.value === value;
    const Icon = option.icon;
    const inside = (
      <>
        {Icon && <Icon className="size-4" aria-hidden />}
        {option.iconOnly === true ? (
          <span className="sr-only">{option.label}</span>
        ) : (
          <span
            className={cn(
              styles.segLabel,
              option.iconOnly === "phone" && "max-sm:sr-only",
            )}
            data-label={option.label}
          >
            <span>{option.label}</span>
          </span>
        )}
      </>
    );
    const shared = {
      className: styles.segItem,
      "data-on": on ? "" : undefined,
      "data-value": option.value,
      title: option.iconOnly ? option.label : undefined,
    };
    return option.href !== undefined && links ? (
      <Link
        key={option.value}
        href={option.href}
        replace={!option.push}
        scroll={false}
        aria-current={on ? "true" : undefined}
        // Not called for a click that opens a new tab, which moves nothing.
        onNavigate={(event) => {
          event.preventDefault();
          const { href = "", push } = option;
          startTransition(() => {
            setTapped(option.value);
            onChange?.(option.value);
            router[push ? "push" : "replace"](href, { scroll: false });
          });
        }}
        {...shared}
      >
        {inside}
      </Link>
    ) : (
      // biome-ignore lint/a11y/useSemanticElements: a row of radio inputs cannot carry the sliding thumb; the roles and arrow keys give the same behaviour
      <button
        key={option.value}
        type="button"
        role="radio"
        aria-checked={on}
        tabIndex={on ? 0 : -1}
        onClick={() => onChange?.(option.value)}
        {...shared}
      >
        {inside}
      </button>
    );
  });

  const thumbStyle = thumb
    ? ({ "--x": `${thumb.x}px`, "--w": `${thumb.w}px` } as CSSProperties)
    : undefined;
  const body = (
    <>
      <span className={styles.segTrack} aria-hidden="true">
        {thumb && (
          <span className={styles.segThumb} style={thumbStyle}>
            <span
              key={value}
              className={styles.segFace}
              data-from={from ?? undefined}
            />
          </span>
        )}
      </span>
      {items}
    </>
  );

  return links ? (
    <nav
      ref={track}
      aria-label={label}
      className={cn(styles.seg, className)}
      data-ready={ready && thumb ? "" : undefined}
    >
      {body}
    </nav>
  ) : (
    <div
      ref={track}
      role="radiogroup"
      aria-label={label}
      className={cn(styles.seg, className)}
      data-ready={ready && thumb ? "" : undefined}
      onKeyDown={onKeyDown}
    >
      {body}
    </div>
  );
}

/**
 * What the switch changes: the new view fades in where the old one was.
 * Give it the current choice as `swapKey`.
 */
export function FadeSwap({
  swapKey,
  children,
  className,
}: {
  swapKey: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div key={swapKey} className={cn(styles.fade, className)}>
      {children}
    </div>
  );
}
