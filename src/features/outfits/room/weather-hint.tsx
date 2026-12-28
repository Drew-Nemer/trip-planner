"use client";

import { useEffect, useState } from "react";
import { frost } from "@/components/kit/day";
import { hasSeen, markSeen } from "@/features/guide/seen";
import styles from "./room.module.css";

/** How long the words stay, in milliseconds. */
const STAYS = 7000;

/**
 * What a look lacks for the weather: said in words beside the button the
 * first time the look is opened, and a red dot from then on.
 */
export function WeatherHint({
  outfitId,
  children,
}: {
  outfitId: string;
  /** "Nothing warm goes over this yet." */
  children: string;
}) {
  const [saying, setSaying] = useState(false);
  useEffect(() => {
    // Another lack is news again.
    const id = `weather-${outfitId}-${children}`;
    if (hasSeen(id)) return;
    setSaying(true);
    const timer = setTimeout(() => {
      markSeen(id);
      setSaying(false);
    }, STAYS);
    return () => clearTimeout(timer);
  }, [outfitId, children]);

  return (
    <>
      <span className={styles.nudge} aria-hidden />
      {saying && (
        <output className={`${frost("words")} ${styles.hint}`}>
          {children}
        </output>
      )}
    </>
  );
}
