"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import {
  useEffect,
  useEffectEvent,
  useId,
  useLayoutEffect,
  useRef,
} from "react";
import { frost } from "@/components/kit/day/frost";
import { BUILDS_OFFERED, type Build } from "@/features/outfits/croquis/croquis";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { cn } from "@/lib/utils";
import type { Figure } from "./avatar";
import styles from "./figure-picker.module.css";
import { PLAIN_CLOTHES } from "./plain-clothes";

const LAST = BUILDS_OFFERED.length - 1;
const capitalized = (word: string) => word[0].toUpperCase() + word.slice(1);

/** How far the row slides from one build to the next. */
const stepOf = (track: HTMLElement) =>
  (track.scrollWidth - track.clientWidth) / LAST;

/**
 * Every build side by side, the chosen one in the middle and the others pale.
 * The one that is slid to the middle is the choice, so a swipe picks, and so
 * do a tap on another one, the arrows beside it and the arrow keys.
 */
export function BuildRow({
  name,
  figure,
  othersSkin,
  onSlide,
}: {
  name: string;
  figure: Figure;
  /** The skin of the pale ones, which may lag behind the chosen one's. */
  othersSkin?: string;
  onSlide: (build: Build) => void;
}) {
  const track = useRef<HTMLDivElement>(null);
  // The build the row is sliding to by itself. What it passes is no choice.
  const heading = useRef<number>(undefined);
  const group = useId();
  const at = BUILDS_OFFERED.indexOf(figure.build ?? "regular");

  const slideTo = (index: number, behavior: ScrollBehavior) => {
    const row = track.current;
    const step = row ? stepOf(row) : 0;
    if (!row || step <= 0) return;
    if (Math.abs(row.scrollLeft - index * step) < 2) return;
    heading.current = index;
    row.scrollTo({ left: index * step, behavior });
  };
  const inPlace = useEffectEvent(() => slideTo(at, "instant"));

  // Before it is first seen, and whenever its room changes.
  useLayoutEffect(() => {
    if (!track.current) return;
    const sized = new ResizeObserver(() => inPlace());
    sized.observe(track.current);
    return () => sized.disconnect();
  }, []);

  function onScroll() {
    const row = track.current;
    const step = row ? stepOf(row) : 0;
    if (!row || step <= 0) return;
    const nearest = Math.round(row.scrollLeft / step);
    if (heading.current !== undefined) {
      if (nearest === heading.current) heading.current = undefined;
    } else if (nearest !== at) {
      onSlide(BUILDS_OFFERED[nearest]);
    }
  }
  const letGo = () => {
    heading.current = undefined;
  };

  // A choice made without sliding, or one that could not be saved.
  const follow = useEffectEvent((index: number) => {
    const row = track.current;
    const step = row ? stepOf(row) : 0;
    if (!row || step <= 0) return;
    if (Math.round(row.scrollLeft / step) !== index) slideTo(index, "auto");
  });
  useEffect(() => follow(at), [at]);

  const arrow = cn(frost("button"), "press", styles.arrow);
  return (
    <div
      role="radiogroup"
      aria-label={`${name}’s build`}
      className={styles.builds}
    >
      <div className={styles.stage}>
        <div
          ref={track}
          className={styles.track}
          onScroll={onScroll}
          onPointerDown={letGo}
          onWheel={letGo}
        >
          {BUILDS_OFFERED.map((build, index) => (
            <label
              key={build}
              className={styles.build}
              data-on={index === at ? "" : undefined}
            >
              <input
                type="radio"
                name={group}
                aria-label={capitalized(build)}
                checked={index === at}
                onChange={() => onSlide(build)}
                className="sr-only"
              />
              <CroquisFigure
                looks={PLAIN_CLOTHES}
                label=""
                {...figure}
                build={build}
                skin={index === at ? figure.skin : othersSkin}
              />
            </label>
          ))}
        </div>
        {at > 0 && (
          <button
            type="button"
            aria-label="Previous build"
            tabIndex={-1}
            className={arrow}
            data-side="before"
            onClick={() => onSlide(BUILDS_OFFERED[at - 1])}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
        )}
        {at < LAST && (
          <button
            type="button"
            aria-label="Next build"
            tabIndex={-1}
            className={arrow}
            data-side="after"
            onClick={() => onSlide(BUILDS_OFFERED[at + 1])}
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        )}
      </div>
    </div>
  );
}
