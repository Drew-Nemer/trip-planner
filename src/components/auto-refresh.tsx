"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useTransition } from "react";
import { askStamp, isBehind } from "@/features/offline/stamp";
import { sendTicks, TICKS_SENT } from "@/features/offline/tick-store";
import { isSavedCopy } from "@/features/support/saved-copy";
import { isUnderway } from "@/features/support/underway";
import { checkConnection, isOutdated } from "./connection";
import { announceSaved } from "./save-failed";

/** How often waiting ticks are sent, and a reading that was held up is tried. */
const BEAT_MS = 10_000;
/** How often it asks whether anything changed. */
const ASK_MS = 30_000;
const TYPED_IN = "input:not([type=checkbox]), textarea, select";

/**
 * Keeps two people's screens in step. It asks for a few letters that change
 * when the household does, and reads the page again only then, or when it
 * has been open for some minutes. The same beat sends the packing ticks that
 * were made without signal.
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
  const screen = useRef({ stamp, at: 0 });
  useEffect(() => {
    screen.current = { stamp, at: Date.now() };
  }, [stamp]);
  const [reading, startReading] = useTransition();
  const isReading = useRef(false);
  useEffect(() => {
    isReading.current = reading;
  }, [reading]);

  useEffect(() => {
    let asking = false;
    let askedAt = 0;
    /** Something was sent from here that the page doesn't show yet. */
    let owed = false;

    // Not on a saved copy, which was asked for because the latest would not
    // load. Nor while a page, a save or the last reading is on its way: that
    // would start it all over, and on a weak signal it would never arrive.
    const free = () =>
      document.visibilityState === "visible" &&
      !isSavedCopy() &&
      !isReading.current &&
      !isUnderway();
    // A reading never lands in the middle of an edit. What was just ticked is
    // counted in places behind an open sheet too.
    const idle = () =>
      free() &&
      (owed
        ? !document.activeElement?.matches(TYPED_IN)
        : !document.querySelector("dialog[open]"));

    const ask = async () => {
      if (asking || !idle()) return;
      asking = true;
      askedAt = Date.now();
      try {
        // A reading that gets no answer makes the browser reload the page,
        // which would lose whatever is being typed. So ask first, cheaply:
        // a phone waking up, or on one bar, often has no connection yet.
        // After a new release a reading reloads the page too, so that waits
        // for a tap on the note that says so (see `NewVersion`).
        if (!(await checkConnection()) || isOutdated()) return;
        const latest = await askStamp(spaceKey);
        const now = Date.now();
        if (!(owed || isBehind(screen.current, latest, now)) || !idle()) return;
        owed = false;
        // Even if it turns out the same, it is as good as new.
        screen.current.at = now;
        startReading(() => router.refresh());
      } finally {
        asking = false;
      }
    };
    const beat = () => {
      // Whatever is on screen, ticks that wait may go. Phones say when they
      // join a network, not when it starts to answer, so this keeps trying.
      void sendTicks(spaceKey);
      if (owed || Date.now() - askedAt >= ASK_MS) void ask();
    };
    const back = () => {
      void sendTicks(spaceKey);
      void ask();
    };
    const sent = () => {
      announceSaved();
      owed = true;
      void ask();
    };
    back();
    const timer = setInterval(beat, BEAT_MS);
    document.addEventListener("visibilitychange", back);
    window.addEventListener("online", back);
    window.addEventListener(TICKS_SENT, sent);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", back);
      window.removeEventListener("online", back);
      window.removeEventListener(TICKS_SENT, sent);
    };
  }, [router, spaceKey]);

  return null;
}
