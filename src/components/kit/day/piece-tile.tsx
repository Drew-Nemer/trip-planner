"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";
import { frost } from "./frost";
import { pieceLabel } from "./labels";
import { Tick } from "./marks";

/**
 * One piece of what she wears, as a small picture on glass beside her. A teal
 * tick when it is packed; a red ring and the words when it is not; a black
 * ring while it is the one being changed.
 *
 * With `onClick` it is a button. Without, it is only the picture, to put
 * inside something that already is one, such as a `DragPiece`.
 */
export function PieceTile({
  name,
  packed,
  chosen = false,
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
      {packed && <Tick />}
      {packed === false && (
        <span
          className={cn(frost("words"), styles.toPack)}
          data-side={wordsAt}
          aria-hidden
        >
          To pack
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
