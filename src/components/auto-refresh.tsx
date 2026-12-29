"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect } from "react";
import { sendTicks, TICKS_SENT } from "@/features/offline/tick-store";
import { isSavedCopy } from "@/features/support/saved-copy";
import { checkConnection, isOutdated } from "./connection";
import { announceSaved } from "./save-failed";

const INTERVAL_MS = 10_000;
const TYPED_IN = "input:not([type=checkbox]), textarea, select";

/**
 * Keeps two people's screens in step: re-reads the page's data every few
 * seconds while the tab is visible, and straight away when it is reopened.
 * The same beat sends the packing ticks that were made without signal.
 */
export function AutoRefresh() {
  const router = useRouter();
  const { spaceKey } = useParams<{ spaceKey: string }>();

  useEffect(() => {
    // Not on a saved copy, which was asked for because the latest would not
    // load.
    const seen = () => document.visibilityState === "visible" && !isSavedCopy();
    // Skip while a sheet is open so a refresh never lands mid-edit.
    const idle = () => seen() && !document.querySelector("dialog[open]");
    const reread = async (allowed: () => boolean) => {
      if (!allowed()) return;
      // A re-read that gets no answer makes the browser reload the page,
      // which would lose whatever is being typed. So ask first, cheaply:
      // a phone waking up, or on one bar, often has no connection yet.
      // After a new release a re-read reloads the page too, so that waits for
      // a tap on the note that says so (see `NewVersion`).
      if ((await checkConnection()) && allowed() && !isOutdated()) {
        router.refresh();
      }
    };
    const beat = () => {
      // Whatever is on screen, ticks that wait may go. Phones say when they
      // join a network, not when it starts to answer, so this keeps trying.
      void sendTicks(spaceKey);
      void reread(idle);
    };
    const sent = () => {
      announceSaved();
      // What was just ticked is counted in places behind an open sheet too.
      void reread(() => seen() && !document.activeElement?.matches(TYPED_IN));
    };
    void sendTicks(spaceKey);
    const timer = setInterval(beat, INTERVAL_MS);
    document.addEventListener("visibilitychange", beat);
    window.addEventListener("online", beat);
    window.addEventListener(TICKS_SENT, sent);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", beat);
      window.removeEventListener("online", beat);
      window.removeEventListener(TICKS_SENT, sent);
    };
  }, [router, spaceKey]);

  return null;
}
