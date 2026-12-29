"use client";

import { Plus } from "lucide-react";
import Link from "next/link";
import { useStartAdding } from "@/features/add-plan/adding";
import { BASE_CLOTHES, type Look } from "@/features/board/stops";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import type { Scene } from "@/features/pictures/scenery";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import plane from "@/features/pictures/standing/plane.webp";
import suitcase from "@/features/support/pictures/suitcase.webp";
import type { Traveller } from "./days";
import styles from "./first-plan.module.css";

/**
 * A trip without plans: she stands ready where it goes, and there is one
 * thing to do. Drawn in design/supporting, "Empty trip".
 */
export function FirstPlan({
  who,
  looks,
  scene,
}: {
  who: Traveller;
  looks: Record<string, Look>;
  scene: Scene;
}) {
  const startAdding = useStartAdding();
  const look = Object.values(looks).find(({ pieces }) => pieces.length > 0);
  return (
    <div className={styles.page}>
      <SceneryPicture key={scene} scene={scene} />
      <div aria-hidden className={styles.veil} />
      <div className={styles.words}>
        <h1 className="title-page text-[2.125rem]/[2.375rem] text-balance md:text-[3.25rem]/[3.5rem]">
          Where does it start?
        </h1>
        <p className="mt-2 text-base/[1.375rem] font-semibold md:mt-3">
          One plan is enough. The rest can wait.
        </p>
      </div>
      <div className={styles.ground}>
        <Link
          href={who.links.outfits}
          aria-label={look ? `Change ${look.name}` : "Choose what to wear"}
          className={styles.her}
        >
          <OutfitFigure
            pieces={look?.pieces ?? BASE_CLOTHES}
            styling={look?.styling}
            figure={who.figure}
            label=""
          />
        </Link>
        <Link
          href={who.links.packing}
          aria-label="Open packing"
          className={styles.suitcase}
        >
          <Drawing picture={suitcase} />
        </Link>
        <div className={styles.plane}>
          <Drawing picture={plane} />
        </div>
      </div>
      <button
        type="button"
        aria-label="Add the first plan"
        onClick={() => startAdding({ adds: "plan" })}
        className={styles.add}
      >
        <Plus className="size-7" strokeWidth={2.75} aria-hidden />
      </button>
    </div>
  );
}

function Drawing({
  picture: { src, width, height },
}: {
  picture: { src: string; width: number; height: number };
}) {
  return (
    // biome-ignore lint/performance/noImgElement: a small drawing that ships with the app
    <img
      src={src}
      width={width}
      height={height}
      alt=""
      draggable={false}
      className="relative h-auto w-full select-none"
    />
  );
}
