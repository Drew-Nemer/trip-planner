"use client";

import Link from "next/link";
import { memo } from "react";
import { routes } from "@/lib/routes";
import { GhostFigure } from "../ghost-figure";
import { OutfitFigure } from "../outfit-figure";
import styles from "./carousel.module.css";
import { Place } from "./place";
import type { SlideInPlace } from "./slides";
import { lookStyle } from "./use-glide";

/** A computer shows two on each side, and one more is on its way in. */
const LOOKS = 3;

/** Which choice of each look is on show, from 0. */
export type Showing = Record<string, number>;

/**
 * The look in the middle with the ones before and after it, and the places
 * behind them. Only what can come into view is there: three looks to each
 * side, and the picture of the place next door.
 */
export const Scene = memo(function Scene({
  slides,
  middle,
  showing,
  spaceKey,
  tripId,
  onChoose,
}: {
  slides: SlideInPlace[];
  middle: number;
  showing: Showing;
  spaceKey: string;
  tripId: string;
  /** Opens the choosing of a look for a place without one. */
  onChoose: (key: string) => void;
}) {
  const near = slides
    .map((slide, at) => ({ slide, at }))
    .filter(({ at }) => Math.abs(at - middle) <= LOOKS);
  return (
    <>
      {near
        .filter(({ at }) => Math.abs(at - middle) <= 1)
        .map(({ slide, at }) => (
          <Place
            key={slide.key}
            at={at}
            from={middle}
            scene={slide.scene}
            light={slide.light}
            building={slide.building}
          />
        ))}
      {near.map(({ slide, at }) => {
        const { dressed } = slide;
        const isMiddle = at === middle;
        return (
          <div
            key={slide.key}
            className={styles.look}
            data-at={at}
            data-is="look"
            data-people={
              dressed.length > 3
                ? "many"
                : dressed.length > 1
                  ? dressed.length
                  : undefined
            }
            style={lookStyle(at - middle)}
            aria-hidden={isMiddle ? undefined : true}
          >
            {dressed.map((one) => (
              <Link
                key={one.outfitId}
                href={routes.outfit(spaceKey, tripId, one.outfitId)}
                className={styles.person}
                draggable={false}
                tabIndex={isMiddle ? undefined : -1}
                aria-label={`Change ${one.name ? `${one.name}’s look` : "the look"} for ${slide.title}`}
              >
                <OutfitFigure
                  pieces={one.choices[showing[one.outfitId] ?? one.counts]}
                  label=""
                  styling={one.styling}
                  figure={one.figure}
                />
              </Link>
            ))}
            {dressed.length === 0 && (
              <NobodyYet
                slide={slide}
                isMiddle={isMiddle}
                href={
                  slide.started &&
                  routes.outfit(spaceKey, tripId, slide.started)
                }
                onChoose={onChoose}
              />
            )}
          </div>
        );
      })}
    </>
  );
});

/** The outline of a person where nothing is chosen: a tap chooses. */
function NobodyYet({
  slide,
  isMiddle,
  href,
  onChoose,
}: {
  slide: SlideInPlace;
  isMiddle: boolean;
  /** The look that was started for it, to put something on. */
  href: string | null;
  onChoose: (key: string) => void;
}) {
  const outline = <GhostFigure className={styles.outline} />;
  const label = `Choose a look for ${slide.title}`;
  if (!isMiddle) return <span className={styles.person}>{outline}</span>;
  return href ? (
    <Link href={href} className={styles.person} aria-label={label}>
      {outline}
    </Link>
  ) : (
    <button
      type="button"
      className={styles.person}
      aria-label={label}
      aria-haspopup="dialog"
      onClick={() => onChoose(slide.key)}
    >
      {outline}
    </button>
  );
}
