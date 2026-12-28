"use client";

import { useEffect, useRef, useState } from "react";
import { SAVED } from "@/components/save-failed";
import type { Activity } from "@/lib/database.types";

/** How long after a save a new plan counts as the one just added. */
const JUST_SAVED_MS = 5000;

/**
 * Brings a plan that was just added into view and lights it up for a moment,
 * since an evening plan lands below the screen. Only after a save made here:
 * a plan someone else adds must not move the page.
 */
export function ShowAdded({
  plans,
  days,
}: {
  /** The plans on screen. */
  plans: Pick<Activity, "id" | "title" | "created_at">[];
  /** The days on screen. Looking at other days is not adding to them. */
  days: string;
}) {
  const before = useRef({ days, ids: new Set(plans.map(({ id }) => id)) });
  const savedAt = useRef(Number.NEGATIVE_INFINITY);
  const [added, setAdded] = useState("");

  useEffect(() => {
    const onSaved = () => {
      savedAt.current = performance.now();
    };
    window.addEventListener(SAVED, onSaved);
    return () => window.removeEventListener(SAVED, onSaved);
  }, []);

  useEffect(() => {
    const old = before.current;
    before.current = { days, ids: new Set(plans.map(({ id }) => id)) };
    if (old.days !== days) return;
    // A save also brings in what others added meanwhile. The newest is the
    // one just made here.
    const fresh = plans
      .filter(({ id }) => !old.ids.has(id))
      .sort((a, b) => b.created_at.localeCompare(a.created_at))[0];
    if (!fresh) return;

    const show = () => {
      window.removeEventListener(SAVED, show);
      // One of many at the same hour can be folded away behind "+1 more",
      // which is then what lights up.
      const plan = [
        ...document.querySelectorAll(
          `[data-plan="${fresh.id}"], [data-holds~="${fresh.id}"]`,
        ),
      ].find((element) => element.getClientRects().length > 0);
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      plan?.scrollIntoView({
        block: "center",
        inline: "nearest",
        behavior: still ? "instant" : "smooth",
      });
      plan?.animate(
        [
          { boxShadow: "0 0 0 3px var(--foreground)", borderRadius: "14px" },
          { boxShadow: "0 0 0 3px transparent", borderRadius: "14px" },
        ],
        { duration: 1800, easing: "ease-in" },
      );
      setAdded(`${fresh.title} is on the calendar.`);
    };
    // The new plan and the word that it saved can arrive in either order.
    if (performance.now() - savedAt.current < JUST_SAVED_MS) return show();
    window.addEventListener(SAVED, show);
    const late = setTimeout(
      () => window.removeEventListener(SAVED, show),
      JUST_SAVED_MS,
    );
    return () => {
      clearTimeout(late);
      window.removeEventListener(SAVED, show);
    };
  }, [plans, days]);

  return (
    <p className="sr-only" aria-live="polite">
      {added}
    </p>
  );
}
