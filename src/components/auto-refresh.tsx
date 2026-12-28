"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { isSavedCopy } from "@/features/support/saved-copy";
import { checkConnection, isOutdated } from "./connection";

const INTERVAL_MS = 10_000;

/**
 * Keeps two people's screens in step: re-reads the page's data every few
 * seconds while the tab is visible, and straight away when it is reopened.
 */
export function AutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    // Skip while a sheet is open so a refresh never lands mid-edit, and on a
    // saved copy, which was asked for because the latest would not load.
    const idle = () =>
      document.visibilityState === "visible" &&
      !isSavedCopy() &&
      !document.querySelector("dialog[open]");
    const refreshIfVisible = async () => {
      if (!idle()) return;
      // A re-read that gets no answer makes the browser reload the page,
      // which would lose whatever is being typed. So ask first, cheaply:
      // a phone waking up, or on one bar, often has no connection yet.
      // After a new release a re-read reloads the page too, so that waits for
      // a tap on the note that says so (see `NewVersion`).
      if ((await checkConnection()) && idle() && !isOutdated()) {
        router.refresh();
      }
    };
    const timer = setInterval(refreshIfVisible, INTERVAL_MS);
    document.addEventListener("visibilitychange", refreshIfVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
    };
  }, [router]);

  return null;
}
