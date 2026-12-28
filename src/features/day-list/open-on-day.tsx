"use client";

import { useEffect } from "react";
import { useNow } from "@/components/use-now";

/**
 * Brings a day up when the page opens: the one asked for, or else today,
 * with the line of now in view. A page come back to stays where it was.
 */
export function OpenOnDay({ day }: { day: string | null }) {
  const today = useNow()?.today;
  // biome-ignore lint/correctness/useExhaustiveDependencies: midnight passing must not move the page
  useEffect(() => {
    // After the browser and the router have put the page where they want it.
    const frame = requestAnimationFrame(() => {
      if (window.scrollY > 0 || window.location.hash) return;
      const now = day === null || day === today;
      const line = now ? document.getElementById("now") : null;
      const top = document.getElementById(`day-${day ?? today}`);
      if (line) line.scrollIntoView({ block: "center", behavior: "instant" });
      else top?.scrollIntoView({ block: "start", behavior: "instant" });
    });
    return () => cancelAnimationFrame(frame);
  }, [day]);
  return null;
}
