"use client";

import { useEffect, useRef } from "react";
import { frost } from "@/components/kit/day";
import { glide } from "@/components/kit/motion/flights";
import { formatWeekday } from "@/lib/dates";
import { cn } from "@/lib/utils";
import { GhostFigure } from "../ghost-figure";
import { OutfitFigure } from "../outfit-figure";
import styles from "./carousel.module.css";
import type { SlideInPlace } from "./slides";

type Placed = { slide: SlideInPlace; at: number };

/** The looks of each day together, in the order they come. */
function byDay(slides: SlideInPlace[]) {
  const days: { day: string | null; looks: Placed[] }[] = [];
  for (const [at, slide] of slides.entries()) {
    const open = days.at(-1);
    if (open && open.day === slide.day) open.looks.push({ slide, at });
    else days.push({ day: slide.day, looks: [{ slide, at }] });
  }
  return days;
}

/**
 * Every look of the trip in a row at the bottom, small, under its day. It
 * slides, and a tap goes there. The one in the middle is ringed, and the row
 * moves along so that it stays in view.
 */
export function LookRow({
  slides,
  current,
  onPick,
}: {
  slides: SlideInPlace[];
  current: number;
  onPick: (at: number) => void;
}) {
  const track = useRef<HTMLOListElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: follows the ring
  useEffect(() => {
    const box = track.current;
    const look = box?.querySelector<HTMLElement>("[aria-current]");
    if (!box || !look) return;
    const its = look.getBoundingClientRect();
    const inside = box.getBoundingClientRect();
    const middle = its.left - inside.left - (inside.width - its.width) / 2;
    box.scrollBy({ left: middle, behavior: glide() });
  }, [current, slides]);

  return (
    <nav aria-label="All outfits" className={cn(frost("bar"), styles.row)}>
      <ol ref={track} className={styles.track}>
        {byDay(slides).map(({ day, looks }) => (
          <li key={day ?? "none"} className={styles.day}>
            <span aria-hidden>
              {day ? formatWeekday(day).slice(0, 3) : "Any day"}
            </span>
            {looks.map(({ slide, at }) => (
              <button
                key={slide.key}
                type="button"
                className={styles.small}
                aria-current={at === current ? "true" : undefined}
                aria-label={`${slide.title}, ${slide.when}${slide.dressed.length === 0 ? ", nothing chosen yet" : ""}`}
                onClick={() => onPick(at)}
              >
                {slide.dressed.length === 0 && (
                  <span aria-hidden>
                    <GhostFigure className="h-full" />
                  </span>
                )}
                {slide.dressed.map((one) => (
                  <span key={one.outfitId} aria-hidden>
                    <OutfitFigure
                      pieces={one.choices[one.counts]}
                      label=""
                      styling={one.styling}
                      figure={one.figure}
                    />
                  </span>
                ))}
              </button>
            ))}
          </li>
        ))}
      </ol>
    </nav>
  );
}
