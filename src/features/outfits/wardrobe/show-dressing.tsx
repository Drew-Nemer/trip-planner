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

/** The plan of the look tapped last: one look can stand on several shelves. */
let tapped: string | undefined;

export function rememberStand(target: EventTarget) {
  if (target instanceof Element) {
    tapped = target.closest<HTMLElement>("[data-look]")?.dataset.plan;
  }
}

/**
 * Back from the stage: the page opens at the shelf she came from. The address
 * names the look after the #, and the browser can't go there by itself, since
 * the shelves arrive after the page does.
 */
export function BackToShelf() {
  useLayoutEffect(() => {
    const name = CSS.escape(window.location.hash.slice(1));
    const stands = [
      ...document.querySelectorAll<HTMLElement>(`[data-look="${name}"]`),
    ];
    const look =
      stands.find(({ dataset }) => dataset.plan === tapped) ?? stands[0];
    look?.scrollIntoView({ block: "center", behavior: "instant" });
  }, []);
  return null;
}
