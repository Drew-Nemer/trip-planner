"use client";

import { usePathname } from "next/navigation";
import { sceneFiles } from "@/features/pictures/scene-files";
import { useSeenTrip } from "@/features/support/seen-trip";
import { ROOM } from "./pictures";
import styles from "./room.module.css";
import { useRoomScene } from "./view-state";

/**
 * The window and the quilt, behind everything on the screen, and outside the
 * window the place this trip goes to. While the page is loading that is what
 * this device remembers of the trip, and only sky when it knows nothing.
 */
export function RoomPicture({ bags = false }: { bags?: boolean }) {
  const seen = useSeenTrip(usePathname().split("/")[4]);
  const scene = useRoomScene() ?? seen?.scene;
  return (
    <div className={styles.room} data-low={bags || undefined} aria-hidden>
      <div className={styles.outside}>
        {scene && (
          // The wide picture on a phone too: the window is wide and low.
          // biome-ignore lint/performance/noImgElement: it only decorates, and is small already
          <img src={sceneFiles(scene).computer} alt="" draggable={false} />
        )}
      </div>
      <picture>
        <source media="(min-width: 64rem)" srcSet={ROOM.wide.src} />
        <img
          src={bags ? ROOM.bed.src : ROOM.tall.src}
          alt=""
          draggable={false}
        />
      </picture>
    </div>
  );
}
