"use client";

import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { sendOutboxes } from "@/features/offline/outboxes";
import { copyHeld, endCopy } from "@/features/offline/shown-copy";
import {
  askStamp,
  isBehind,
  readAt,
  restAfter,
} from "@/features/offline/stamp";
import { sendTicks, TICKS_SENT } from "@/features/offline/tick-store";
import { isSavedCopy } from "@/features/support/saved-copy";
import { begin, isUnderway } from "@/features/support/underway";
import { wouldLoad } from "@/features/support/would-load";
import { checkConnection, isOutdated } from "./connection";
import { MAYBE_SAVED, SAVED } from "./save-failed";

/** Fired on the window when the other phone's changes came in. */
export const CAUGHT_UP = "trip-caught-up";

/** How often waiting ticks are sent, and a reading that was held up is tried. */
const BEAT_MS = 10_000;
/** How often it asks whether anything changed. */
const ASK_MS = 30_000;
/** How soon it looks again whether the way is free. */
const AGAIN_MS = 500;
const TYPED_IN = "input:not([type=checkbox]), textarea, select";

/**
 * Keeps two people's screens in step. It asks for a few letters that change
 * when the household does, and reads the page again only then, or when it
 * has been open for some minutes. The same beat sends the packing ticks and
 * the taps at checkout that were made without signal.
 */
export function AutoRefresh({
  spaceKey,
  stamp,
}: {
  spaceKey: string;
  /** What the household looked like when the page on screen was read. */
  stamp: string | null;
}) {
  const router = useRouter();
  const path = usePathname();
  const look = useRef<() => void>(undefined);
  const screen = useRef({ stamp, at: 0 });
  useEffect(() => {
    screen.current = { stamp, at: readAt(copyHeld(), Date.now()) };
  }, [stamp]);
  const [reading, startReading] = useTransition();
  useEffect(() => {
    if (!reading) return;
    const end = begin("readings");
    return () => {
      end();
      endCopy();
      window.dispatchEvent(new Event(CAUGHT_UP));
    };
  }, [reading]);

  useEffect(() => {
    let asking = false;
    let askedAt = 0;
    /** Something was sent from here that the page may not show yet. */
    let owed = false;
    /** Another page came on screen, and that may be one from memory. */
    let moved = false;
    /** How often in a row nothing answered, and until when it rests then. */
    let misses = 0;
    let restUntil = 0;

    // Not on a copy that was asked for because the latest would not load. Nor
    // while a page, a save or the last reading is on its way: that would
    // start it all over, and on a weak signal it would never arrive.
    const free = () =>
      document.visibilityState === "visible" && !isSavedCopy() && !isUnderway();
    // A reading never lands in the middle of an edit. What was just ticked is
    // counted in places behind an open sheet too.
    const idle = () =>
      free() &&
      (owed
        ? !document.activeElement?.matches(TYPED_IN)
        : !document.querySelector("dialog[open]"));

    /** Something here is old for certain, so this can't wait for long. */
    const isLate = () => owed || copyHeld() !== null;
    let again: ReturnType<typeof setTimeout> | undefined;

    const ask = async () => {
      clearTimeout(again);
      if (asking || Date.now() < restUntil) return;
      if (!idle()) {
        if (moved || isLate()) again = setTimeout(ask, AGAIN_MS);
        return;
      }
      let missed = false;
      asking = true;
      moved = false;
      askedAt = Date.now();
      try {
        // A reading that gets no answer makes the browser reload the page,
        // which would lose whatever is being typed. So ask first, cheaply:
        // a phone waking up, or on one bar, often has no connection yet.
        // After a new release a reading reloads the page too, so that waits
        // for a tap on the note that says so (see `NewVersion`).
        if (!(await checkConnection()) || isOutdated()) return;
        const latest = await askStamp(spaceKey);
        missed = latest === null;
        misses = missed ? misses + 1 : 0;
        // Shown because nothing answered in time, but nothing changed since.
        if (latest !== null && latest === screen.current.stamp) endCopy();
        const now = Date.now();
        if (!owed && !isBehind(screen.current, latest, now)) return;
        // It may be the database that doesn't answer. What is on screen is
        // worth more than an error in its place.
        if (latest === null && !(await wouldLoad())) return;
        if (!idle()) return;
        owed = false;
        // Even if it turns out the same, it is as good as new.
        screen.current.at = now;
        startReading(() => router.refresh());
      } finally {
        if (missed) restUntil = Date.now() + restAfter(misses);
        asking = false;
      }
    };
    const beat = () => {
      // Whatever is on screen, ticks that wait may go. Phones say when they
      // join a network, not when it starts to answer, so this keeps trying.
      void sendTicks(spaceKey);
      void sendOutboxes(spaceKey);
      if (isLate() || Date.now() - askedAt >= ASK_MS) void ask();
    };
    const back = () => {
      void sendTicks(spaceKey);
      void sendOutboxes(spaceKey);
      restUntil = 0;
      void ask();
    };
    const owe = () => {
      owed = true;
      restUntil = 0;
      void ask();
    };
    const sent = () => {
      window.dispatchEvent(new Event(SAVED));
      owe();
    };
    look.current = () => {
      moved = true;
      void ask();
    };
    back();
    const timer = setInterval(beat, BEAT_MS);
    document.addEventListener("visibilitychange", back);
    window.addEventListener("online", back);
    window.addEventListener(TICKS_SENT, sent);
    // "Look before you try again", so there has to be something to see.
    window.addEventListener(MAYBE_SAVED, owe);
    return () => {
      clearInterval(timer);
      clearTimeout(again);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("online", back);
      window.removeEventListener(TICKS_SENT, sent);
      window.removeEventListener(MAYBE_SAVED, owe);
    };
  }, [router, spaceKey]);

  // A page seen in the last minute opens from memory, so it asks right away
  // whether the other phone changed something since.
  // biome-ignore lint/correctness/useExhaustiveDependencies: runs for each page
  useEffect(() => look.current?.(), [path]);

  return null;
}
