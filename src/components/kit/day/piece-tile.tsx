"use client";

import type { ReactNode } from "react";
import { AREA_ICONS } from "@/components/icons";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";
import { frost } from "./frost";
import { pieceLabel } from "./labels";

const Suitcase = AREA_ICONS.packing;

/**
 * One piece of what she wears, as a small picture on glass beside her. A red
 * ring and the words while it is still to pack, and nothing once it is in; a
 * black ring while it is the one being changed.
 *
 * With `onClick` it is a button. Without, it is only the picture, to put
 * inside something that already is one, such as a `DragPiece`.
 */
export function PieceTile({
  name,
  packed,
  chosen = false,
  word,
  wordsAt = "below",
  on = "scenery",
  onClick,
  children,
  className,
}: {
  /** "Camel coat". */
  name: string;
  /** Leave out for what is never packed, such as how her hair is done. */
  packed?: boolean;
  /** Its choices are open now. */
  chosen?: boolean;
  /**
   * Its short name, "Coat", on a tag at its foot. The suitcase of Packing at
   * its corner then says "to pack", so there is one word to a tile.
   */
  word?: string;
  /** Where "To pack" stands: under the tile, or before it where rows are tight. */
  wordsAt?: "below" | "before";
  /** What it lies on. A curtain is dark, so the glass there is whiter. */
  on?: "scenery" | "curtain";
  onClick?: () => void;
  /** The garment's own drawing, `PiecePicture`. An icon only for what has none. */
  children: ReactNode;
  className?: string;
}) {
  const inside = (
    <>
      <span className={styles.drawing} aria-hidden>
        {children}
      </span>
      {packed === false &&
        (word ? (
          <span className={styles.toPackMark} aria-hidden>
            <Suitcase />
          </span>
        ) : (
          <span className={styles.toPack} data-side={wordsAt} aria-hidden>
            To pack
          </span>
        ))}
      {word && (
        <span className={styles.word} aria-hidden>
          {word}
        </span>
      )}
    </>
  );
  const shared = {
    className: cn(
      frost(on === "curtain" ? "button" : "tile"),
      styles.piece,
      className,
    ),
    "data-on": on,
    "data-to-pack": packed === false ? "" : undefined,
    "data-chosen": chosen ? "" : undefined,
    "aria-label": pieceLabel(name, packed),
  };
  if (!onClick) {
    return (
      <span {...shared} role="img">
        {inside}
      </span>
    );
  }
  return (
    <button {...shared} type="button" aria-pressed={chosen} onClick={onClick}>
      {inside}
    </button>
  );
}
