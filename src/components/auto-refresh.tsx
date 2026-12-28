"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { checkConnection } from "./connection";

const INTERVAL_MS = 10_000;

/**
 * Keeps two people's screens in step: re-reads the page's data every few
 * seconds while the tab is visible, and straight away when it is reopened.
 */
export function AutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    // Skip while a sheet is open so a refresh never lands mid-edit.
    const idle = () =>
      document.visibilityState === "visible" &&
      !document.querySelector("dialog[open]");
    const refreshIfVisible = async () => {
      if (!idle()) return;
      // A re-read that gets no answer makes the browser reload the page,
      // which would lose whatever is being typed. So ask first, cheaply:
      // a phone waking up, or on one bar, often has no connection yet.
      if ((await checkConnection()) && idle()) router.refresh();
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
