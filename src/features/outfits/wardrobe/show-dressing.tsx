"use client";

import { useLayoutEffect, useRef } from "react";

/** Its ring and its tag stand out this far, in pixels. */
const AROUND = 10;

/**
 * Brings the look being dressed into view in the wardrobe beside it, without
 * moving the page. It draws nothing.
 */
export function ShowDressing({ outfitId }: { outfitId: string }) {
  const here = useRef<HTMLSpanElement>(null);
  // Before it is drawn, so the shelves never show the first day and then jump.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the ring follows it
  useLayoutEffect(() => {
    const column = here.current?.parentElement;
    const look = column?.querySelector("[data-dressing]");
    if (!column || !look) return;
    for (const box of [look.parentElement, column]) {
      if (!box) continue;
      const inside = box.getBoundingClientRect();
      const its = look.getBoundingClientRect();
      const past = (from: number, to: number, start: number, end: number) =>
        from - AROUND < start
          ? from - AROUND - start
          : Math.max(0, to + AROUND - end);
      box.scrollBy({
        left: past(its.left, its.right, inside.left, inside.right),
        top: past(its.top, its.bottom, inside.top, inside.bottom),
      });
    }
  }, [outfitId]);
  return <span ref={here} hidden />;
}

/** The look tapped last, and its plan: one can stand on several shelves. */
let tapped: { stand?: string; plan?: string } | null = null;

export function rememberStand(target: EventTarget) {
  if (!(target instanceof Element)) return;
  const look = target.closest<HTMLElement>("[data-look]");
  tapped = look && { stand: look.dataset.look, plan: look.dataset.plan };
}

/**
 * Back from the stage: the page opens at the shelf she came from, slid to the
 * look that was open. The arrow on the stage names it after the #, and the
 * browser can't go there by itself, since the shelves arrive after the page
 * does. A swipe back has nothing after the #, so then it is the one tapped
 * last, and how far down the page was is kept by `DayKeeper`.
 */
export function BackToShelf() {
  useLayoutEffect(() => {
    const said = window.location.hash.slice(1);
    const name = said || tapped?.stand;
    if (!name) return;
    const stands = [...document.querySelectorAll<HTMLElement>("[data-look]")];
    const plan = tapped?.plan;
    const named = stands.filter(({ dataset }) => dataset.look === name);
    const look =
      named.find(({ dataset }) => dataset.plan === plan) ??
      named[0] ??
      // It was an empty hanger when it was tapped, and has a look now.
      stands.find(({ dataset }) => plan && dataset.plan === plan);
    look?.scrollIntoView({
      block: said ? "center" : "nearest",
      inline: "center",
      behavior: "instant",
    });
  }, []);
  return null;
}
