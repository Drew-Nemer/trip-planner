"use client";

import { useState } from "react";
import type { Light } from "@/features/pictures/scene-files";
import type { Scene } from "@/features/pictures/scenery";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import styles from "./scene.module.css";

/**
 * The scenery behind a whole page, with the soft veil its title stands on.
 * When the scene changes, the new one fades in over the old one, and only
 * once it is here: with no signal the old one simply stays.
 */
export function SceneBackdrop({
  scene,
  light = "day",
}: {
  scene: Scene;
  light?: Light;
}) {
  const [settled, setSettled] = useState(scene);
  const [here, setHere] = useState<Scene>();
  const layers = settled === scene ? [scene] : [settled, scene];
  return (
    <div className={styles.backdrop} aria-hidden>
      {layers.map((each) => (
        <div
          key={each}
          className={styles.layer}
          data-state={
            each === settled ? undefined : here === each ? "in" : "waiting"
          }
          onAnimationEnd={() => {
            setSettled(each);
            setHere(undefined);
          }}
        >
          <SceneryPicture
            scene={each}
            light={light}
            onLoad={each === settled ? undefined : () => setHere(each)}
          />
        </div>
      ))}
      <div className={styles.veil} />
    </div>
  );
}
