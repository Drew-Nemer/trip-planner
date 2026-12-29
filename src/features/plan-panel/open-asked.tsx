"use client";

import { useEffect } from "react";
import { shownPart } from "@/features/navigation/shown-part";
import { useOpenPlan } from "./panel-host";

const ASKED = /^#plan-(.+)$/;

/**
 * Opens the plan a link names after its #, with its row in view behind it.
 * The browser can't: the days are still on their way when it looks. Reading
 * the address once is enough, so a page come back to stays as it was left.
 */
export function OpenAsked() {
  const open = useOpenPlan();
  useEffect(() => {
    const [, id] = ASKED.exec(window.location.hash) ?? [];
    if (!id) return;
    // After the day strip has put the page where it wants it.
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const { pathname, search } = window.location;
        window.history.replaceState(null, "", pathname + search);
        shownPart(`plan-${id}`)?.scrollIntoView({
          block: "center",
          behavior: "instant",
        });
        open(id);
      });
    });
    return () => cancelAnimationFrame(frame);
  });
  return null;
}
