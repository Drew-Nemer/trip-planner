"use client";

import type { CSSProperties } from "react";
import { SKIN_PATH, SKIN_STEPS, skinAt, skinName, skinStep } from "./skin";
import styles from "./skin-slider.module.css";

/** Starts and ends under the middle of the 36px handle, as the handle does. */
const TRACK = `linear-gradient(to right, ${SKIN_PATH.map(
  (tone, i) =>
    `${tone} calc(18px + (100% - 36px) * ${i / (SKIN_PATH.length - 1)})`,
).join(", ")})`;

/**
 * Skin as one slide from light to deep. A real range input, so a finger, a
 * mouse and the arrow keys all work, and a tap anywhere jumps there.
 */
export function SkinSlider({
  skin,
  onSlide,
  onRelease,
}: {
  /** The tone now, as a color. One that is not on the path shows as it is. */
  skin: string;
  onSlide: (skin: string) => void;
  /** The finger or mouse let go. */
  onRelease: () => void;
}) {
  const step = skinStep(skin);
  return (
    <div className="relative flex h-11 w-full items-center">
      <div
        className="absolute inset-x-0 h-5.5 rounded-[9px] border border-black/10 bg-origin-border"
        style={{ backgroundImage: TRACK }}
        aria-hidden
      />
      <input
        type="range"
        min={0}
        max={SKIN_STEPS}
        value={step}
        aria-label="Skin tone, light to deep"
        aria-valuetext={skinName(step)}
        onChange={(event) => onSlide(skinAt(event.target.valueAsNumber))}
        onPointerUp={onRelease}
        style={{ "--tone": skin } as CSSProperties}
        className={styles.slider}
      />
    </div>
  );
}
