"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import { frost } from "@/components/kit/day";
import { rememberStand } from "./show-dressing";
import styles from "./wardrobe.module.css";

/** The shelf keeps this free at its two ends, in pixels. */
const ENDS = 14;

/**
 * What stands on a shelf. When it is more than fits, the shelf slides
 * sideways, by finger or with an arrow at the end that has more. A look that
 * is only partly in view fades out, so no figure is ever cut in half.
 */
export function Row({ children }: { children: ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState({ left: false, right: false });

  const look = useCallback(() => {
    const shelf = row.current;
    if (!shelf) return;
    const { left, width } = shelf.getBoundingClientRect();
    const slides = shelf.scrollWidth > shelf.clientWidth + 1;
    for (const stand of shelf.children) {
      const box = stand.getBoundingClientRect();
      // The words beside it stand in its margin.
      const words = stand.hasAttribute("data-told")
        ? Number.parseFloat(getComputedStyle(stand).marginRight)
        : 0;
      const right = box.right + words;
      const seen = Math.min(right, left + width) - Math.max(box.left, left);
      const isWhole = seen >= Math.min(box.width + words, width - ENDS) - 2;
      stand.toggleAttribute("data-cut", slides && !isWhole);
    }
    const next = {
      left: slides && shelf.scrollLeft > 2,
      right:
        slides && shelf.scrollLeft + shelf.clientWidth < shelf.scrollWidth - 2,
    };
    setMore((now) =>
      now.left === next.left && now.right === next.right ? now : next,
    );
  }, []);

  // Runs again when looks come and go: `children` is new then.
  // biome-ignore lint/correctness/useExhaustiveDependencies: see above
  useEffect(() => {
    const shelf = row.current;
    if (!shelf) return;
    look();
    const sizes = new ResizeObserver(look);
    sizes.observe(shelf);
    return () => sizes.disconnect();
  }, [look, children]);

  /** On to the first look that is not whole yet, on that side. */
  const slide = (side: -1 | 1) => {
    const shelf = row.current;
    if (!shelf) return;
    const calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    shelf.scrollBy({
      left: side * shelf.clientWidth * 0.7,
      behavior: calm ? "instant" : "smooth",
    });
  };

  return (
    <>
      <ul
        ref={row}
        className={styles.row}
        onScroll={look}
        onClickCapture={(event) => rememberStand(event.target)}
      >
        {children}
      </ul>
      {more.left && (
        <button
          type="button"
          aria-label="Earlier outfits"
          className={`${frost("button")} ${styles.slide}`}
          data-side="left"
          onClick={() => slide(-1)}
        >
          <ChevronLeft className="size-5" aria-hidden />
        </button>
      )}
      {more.right && (
        <button
          type="button"
          aria-label="Later outfits"
          className={`${frost("button")} ${styles.slide}`}
          data-side="right"
          onClick={() => slide(1)}
        >
          <ChevronRight className="size-5" aria-hidden />
        </button>
      )}
    </>
  );
}
