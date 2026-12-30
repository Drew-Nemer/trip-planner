"use client";

import { useRouter } from "next/navigation";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { createPortal } from "react-dom";
import { isCalm } from "@/components/kit/motion/flights";
import { type Pull, pullGoes, watchPull } from "./page-pull";
import styles from "./view-swipe.module.css";

/** How long the two take to come to rest once the finger lets go. */
const RESTS_MS = 240;
/** Lifted, a page is this much smaller, and it is after this many pixels. */
const LIFT = { by: 0.05, after: 60 };
/** The page beside this one is only made ready once this one has settled. */
const DRAWN_AFTER_MS = 900;
/** The view that shows, which a page marks itself. */
const MOVES = '[data-view-page=""]';
/** Phones only: a larger screen has all the views in reach. */
const PHONE = "(width < 48rem)";

/**
 * On a phone, two views of a trip lie side by side like cards. A swipe takes
 * hold of the one that shows: it lifts a little, goes along with the finger,
 * and the other one comes after it. Let go far enough and that one opens;
 * otherwise both spring back.
 *
 * The view that moves is whatever is marked `data-view-page` on the page.
 * What comes after it is its `shape`, as while it loads, until the real one
 * is there. The bars are the frame and stay where they are.
 */
export function ViewSwipe({
  way,
  href,
  shape,
  onTurn,
  onOver,
}: {
  /** The way the finger goes: "left" brings what lies at the right. */
  way: Pull;
  href: string;
  shape: ReactNode;
  /** Told that it was picked, before it opens. */
  onTurn: () => void;
  /** Told when the other one takes up most of the screen, or no longer. */
  onOver: (isOver: boolean) => void;
}) {
  const router = useRouter();
  const [isOpening, startOpening] = useTransition();
  const next = useRef<HTMLDivElement>(null);
  const isTurning = useRef(false);
  const [page, setPage] = useState<HTMLElement | null>(null);
  const [isDrawn, setDrawn] = useState(false);
  // The title strip, which draws this, is glass: what is fixed in there would
  // stay inside it. So the other page goes to the page itself.
  const findPage = useCallback((mark: HTMLElement | null) => {
    if (mark) setPage(mark.closest("main"));
  }, []);

  useEffect(() => {
    if (!window.matchMedia(PHONE).matches) return;
    const soon = setTimeout(() => {
      setDrawn(true);
      router.prefetch(href);
    }, DRAWN_AFTER_MS);
    return () => clearTimeout(soon);
  }, [router, href]);

  /** Puts both `dx` to the side, at once or in one glide. Null is at rest. */
  const put = useCallback(
    (dx: number | null, glides = false) => {
      const now = page?.querySelector<HTMLElement>(MOVES);
      if (!page || !now) return;
      const isDone = dx !== null && Math.abs(dx) >= window.innerWidth;
      const lift = isDone
        ? 0
        : Math.min(1, Math.abs(dx ?? 0) / LIFT.after) * LIFT.by;
      const side = way === "left" ? window.innerWidth : -window.innerWidth;
      for (const [card, from] of [
        [now, 0],
        [next.current, side],
      ] as const) {
        if (!card) continue;
        card.style.transition = glides
          ? `transform ${RESTS_MS}ms cubic-bezier(0.2, 0.8, 0.25, 1)`
          : "none";
        card.style.transform = `translate3d(${from + (dx ?? 0)}px, 0, 0) scale(${1 - lift})`;
      }
    },
    [page, way],
  );

  /** Off the board, and back on it. */
  const lift = useCallback(
    (isUp: boolean) => {
      const now = page?.querySelector<HTMLElement>(MOVES);
      if (!page || !now || page.hasAttribute("data-turning") === isUp) return;
      page.toggleAttribute("data-turning", isUp);
      const { style } = now;
      if (!isUp) {
        for (const card of [now, next.current]) {
          card?.style.removeProperty("transform");
          card?.style.removeProperty("transition");
        }
        style.removeProperty("transform-origin");
        style.removeProperty("clip-path");
        return;
      }
      // A page longer than the screen is cut down to what shows of it.
      const { top, bottom, height } = now.getBoundingClientRect();
      if (height <= window.innerHeight + 1) return;
      const over = Math.max(0, -top);
      const under = Math.max(0, bottom - window.innerHeight);
      style.transformOrigin = `50% ${over + window.innerHeight / 2}px`;
      style.clipPath = `inset(${over}px 0 ${under}px round 1.75rem)`;
    },
    [page],
  );

  const landing = useRef<ReturnType<typeof setTimeout>>(undefined);
  const wasOpening = useRef(false);
  const turn = () => {
    isTurning.current = true;
    onTurn();
    const open = () => startOpening(() => router.push(href, { scroll: false }));
    if (isCalm()) return open();
    put(way === "left" ? -window.innerWidth : window.innerWidth, true);
    landing.current = setTimeout(open, RESTS_MS);
  };
  const goBack = useCallback(
    (glides: boolean) => {
      clearTimeout(landing.current);
      isTurning.current = false;
      if (!glides) return lift(false);
      put(null, true);
      landing.current = setTimeout(() => lift(false), RESTS_MS);
    },
    [put, lift],
  );
  const latest = useRef({ turn, onOver });
  useLayoutEffect(() => {
    latest.current = { turn, onOver };
  });

  useEffect(() => {
    if (!page) return;
    let isOver = false;
    const say = (now: boolean) => {
      if (now !== isOver) latest.current.onOver(now);
      isOver = now;
    };
    const phone = window.matchMedia(PHONE);
    const stop = watchPull({
      page,
      way,
      onMove: (finger) => {
        if (!phone.matches || isTurning.current || isCalm()) return;
        const dx = pullGoes(finger, window.innerWidth, way);
        clearTimeout(landing.current);
        setDrawn(true);
        lift(true);
        put(dx);
        say(Math.abs(dx) > window.innerWidth / 2);
      },
      onEnd: (isDone) => {
        if (!phone.matches || isTurning.current) return;
        say(isDone);
        if (isDone) latest.current.turn();
        else goBack(true);
      },
    });
    return () => {
      stop();
      // This page may be come back to as it is.
      wasOpening.current = false;
      say(false);
      goBack(false);
    };
  }, [page, way, put, lift, goBack]);

  // Still here: the other one didn't open, as can happen without a signal.
  useEffect(() => {
    if (!isOpening && wasOpening.current) {
      latest.current.onOver(false);
      goBack(true);
    }
    wasOpening.current = isOpening;
  }, [isOpening, goBack]);

  return (
    <>
      <span ref={findPage} hidden />
      {page &&
        isDrawn &&
        createPortal(
          <div
            ref={next}
            aria-hidden
            data-view-page="next"
            className={styles.next}
          >
            {shape}
          </div>,
          page,
        )}
    </>
  );
}
