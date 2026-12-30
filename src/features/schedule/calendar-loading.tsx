"use client";

import { usePathname } from "next/navigation";
import type { Days } from "@/features/navigation/trip-views";
import { sceneFiles } from "@/features/pictures/scene-files";
import { useSeenTrip } from "@/features/support/seen-trip";
import styles from "./calendar.module.css";

/** The calendar without its plans: the same board, road and sky. */
export function CalendarLoading() {
  const seen = useSeenTrip(usePathname().split("/")[4]);
  return (
    <div className={`${styles.calendar} ${styles.waiting}`} aria-hidden>
      <div className={styles.banner}>
        {seen?.scene && (
          // biome-ignore lint/performance/noImgElement: one fixed file, made for this size
          <img
            src={sceneFiles(seen.scene).computer}
            alt=""
            className={`scene-arrives ${styles.view}`}
          />
        )}
        <div className={styles.road} />
      </div>
    </div>
  );
}

/** The calendar about to open: its board, or the list's first morning sky. */
export function CalendarShape({ days }: { days?: Days }) {
  return days === 1 ? (
    <div className="flex-1 bg-linear-to-b from-[#f8d8c0] via-[#d9e7ee] to-[#bcd8e8]" />
  ) : (
    <CalendarLoading />
  );
}
