"use client";

import type { CSSProperties, Ref } from "react";
import { PhotoInstead } from "@/features/photos/own-photos";
import type { BuildingPicture } from "@/features/pictures/building-files";
import type { Side } from "./pins";
import styles from "./trip-map.module.css";
import type { Words } from "./words";

/**
 * A place on the map: its small building with its foot on the spot, and its
 * name on a plate below or next to it. Where the plate has no room, its number
 * stays.
 */
export function MapPin({
  ref,
  words,
  label,
  building,
  photoOf,
  tall,
  widest,
  side,
  isHere,
  isMaybe,
  isOver,
  onPick,
}: {
  /** The box that is moved about, with its corner on the spot. */
  ref: Ref<HTMLDivElement>;
  words: Words;
  /** All of it, read out. */
  label: string;
  building: BuildingPicture;
  /** The plan whose own photo can stand there instead, by its id. */
  photoOf: string;
  tall: number;
  /** Of its words. A name on two lines is not to leave half a plate empty. */
  widest: number;
  /** Where its name stands, if it has the room. */
  side: Side | undefined;
  isHere: boolean;
  isMaybe: boolean;
  isOver: boolean;
  onPick: () => void;
}) {
  const { number, when, name } = words;
  const { day, lights } = building;
  return (
    <div ref={ref} className={styles.at}>
      <button
        type="button"
        aria-label={label}
        className={styles.pin}
        data-here={isHere ? "" : undefined}
        data-maybe={isMaybe ? "" : undefined}
        data-over={isOver ? "" : undefined}
        style={
          {
            "--tall": `${tall}px`,
            "--name": `${Math.ceil(widest)}px`,
          } as CSSProperties
        }
        onClick={onPick}
      >
        <span className={styles.picture}>
          <span className={styles.shadow} aria-hidden />
          <PhotoInstead planId={photoOf} className={styles.print}>
            {/* biome-ignore lint/performance/noImgElement: a small picture that is already the right size */}
            <img
              src={day.src}
              width={day.width}
              height={day.height}
              alt=""
              draggable={false}
            />
            {/* biome-ignore lint/performance/noImgElement: a small picture that is already the right size */}
            <img
              src={lights.src}
              width={day.width}
              height={day.height}
              alt=""
              loading="lazy"
              draggable={false}
              className={styles.lights}
            />
          </PhotoInstead>
        </span>
        {(side || number) && (
          <span
            className={styles.plate}
            data-side={side}
            data-small={side ? undefined : ""}
            data-numbered={number ? "" : undefined}
          >
            {number && <span className={styles.number}>{number}</span>}
            {side && (
              <span
                className={styles.words}
                data-centered={number || side !== "below" ? undefined : ""}
              >
                {when && <span className={styles.when}>{when}</span>}
                <span className={styles.name}>{name}</span>
              </span>
            )}
          </span>
        )}
      </button>
    </div>
  );
}
