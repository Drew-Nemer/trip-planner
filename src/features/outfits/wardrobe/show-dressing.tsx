"use client";

import { useEffect, useRef } from "react";

/**
 * Brings the look being dressed into view in the wardrobe beside it, without
 * moving the page. It draws nothing.
 */
export function ShowDressing({ outfitId }: { outfitId: string }) {
  const here = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const column = here.current?.parentElement;
    const look = column?.querySelector(`#outfit-${CSS.escape(outfitId)}`);
    if (!column || !look) return;
    for (const box of [look.parentElement, column]) {
      if (!box) continue;
      const inside = box.getBoundingClientRect();
      const its = look.getBoundingClientRect();
      const past = (from: number, to: number, start: number, end: number) =>
        from < start ? from - start : to > end ? to - end : 0;
      box.scrollBy({
        left: past(its.left, its.right, inside.left, inside.right),
        top: past(its.top, its.bottom, inside.top, inside.bottom),
      });
    }
  }, [outfitId]);
  return <span ref={here} hidden />;
}
