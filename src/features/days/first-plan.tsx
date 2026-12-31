"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { BASE_CLOTHES, type Look } from "@/features/board/stops";
import { FirstSteps } from "@/features/day-list/first-steps";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import type { Scene } from "@/features/pictures/scenery";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import plane from "@/features/pictures/standing/plane.webp";
import suitcase from "@/features/support/pictures/suitcase.webp";
import type { Traveller } from "./days";
import styles from "./first-plan.module.css";

/**
 * A trip without plans: she stands ready where it goes, and what
 * it can begin with stands under her. Drawn in design/supporting, "Empty trip".
 */
export function FirstPlan({
  who,
  looks,
  scene,
  from,
  until,
  gmailFor,
  ideas,
  ideasHref,
}: {
  who: Traveller;
  looks: Record<string, Look>;
  scene: Scene;
  /** The first and the last day of the trip. */
  from: string;
  until: string;
  /** Places that wait without a day, and where they lie. */
  ideas: number;
  ideasHref: string;
} & Pick<ComponentProps<typeof FirstSteps>, "gmailFor">) {
  const look = Object.values(looks).find(({ pieces }) => pieces.length > 0);
  return (
    <div className={`${styles.page} ${gmailFor ? styles.withLine : ""}`}>
      <SceneryPicture key={scene} scene={scene} />
      <div aria-hidden className={styles.veil} />
      <div className={styles.words}>
        <h1 className="title-page text-[2.125rem]/[2.375rem] text-balance md:text-[3.25rem]/[3.5rem]">
          Where does it start?
        </h1>
        <p className="mt-2 text-base/[1.375rem] font-semibold md:mt-3">
          {ideas === 0 ? (
            "Pick one. The rest can wait."
          ) : (
            <>
              Pick one, or start with{" "}
              {/* As tall as a finger, without moving the line. */}
              <Link
                href={ideasHref}
                className="-my-3 inline-block py-3 underline underline-offset-4"
              >
                {ideas === 1 ? "your idea" : `your ${ideas} ideas`}
              </Link>
            </>
          )}
        </p>
      </div>
      <div className={styles.ground}>
        <div className={styles.her}>
          <OutfitFigure
            pieces={look?.pieces ?? BASE_CLOTHES}
            styling={look?.styling}
            figure={who.figure}
            label=""
          />
        </div>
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
      <div className={styles.steps}>
        <FirstSteps from={from} until={until} gmailFor={gmailFor} />
      </div>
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
