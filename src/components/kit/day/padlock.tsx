"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";
import closedPicture from "./pictures/padlock.png";
import openPicture from "./pictures/padlock-open.png";

/**
 * The brass padlock on a look. When it closes, the shackle drops in and the
 * lock gives a small knock; when it opens, the shackle springs up. Each time
 * `tugs` goes up while it is closed, it rattles, and a ring spreads from it so
 * the eye finds what is holding the piece.
 *
 * Only the picture. The button it goes in, and the words for a screen reader,
 * are the screen's. Give its height with `className`.
 */
export function Padlock({
  closed,
  tugs = 0,
  className,
}: {
  closed: boolean;
  /** How often something locked was pulled at. */
  tugs?: number;
  className?: string;
}) {
  const [was, setWas] = useState({ closed, tugs });
  /** What it does now. Nothing when it first appears. */
  const [does, setDoes] = useState<"shuts" | "opens" | "rattles" | null>(null);
  if (was.closed !== closed) {
    setWas({ closed, tugs });
    setDoes(closed ? "shuts" : "opens");
  } else if (was.tugs !== tugs) {
    setWas({ closed, tugs });
    setDoes(closed ? "rattles" : null);
  }

  return (
    <span className={cn(styles.padlock, className)} aria-hidden>
      {/* New for each movement, so that the same one plays again. */}
      <span key={`${closed}-${tugs}`} data-does={does ?? undefined}>
        {closed ? (
          <>
            {/* biome-ignore lint/performance/noImgElement: small drawings that ship with the app */}
            <img src={closedPicture.src} alt="" data-part="shackle" />
            {/* biome-ignore lint/performance/noImgElement: small drawings that ship with the app */}
            <img src={closedPicture.src} alt="" data-part="body" />
          </>
        ) : (
          // biome-ignore lint/performance/noImgElement: small drawings that ship with the app
          <img src={openPicture.src} alt="" data-part="open" />
        )}
      </span>
    </span>
  );
}
