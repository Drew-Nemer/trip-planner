import Image from "next/image";
import type { CSSProperties } from "react";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import styles from "./carousel.module.css";
import type { Behind } from "./place-behind";
import { placeStyle } from "./use-glide";

/** Where a look goes, from edge to edge, with the plan's building in it. */
export function Place({
  at,
  from,
  scene,
  light,
  building,
}: Behind & {
  at: number;
  /** The look in the middle. */
  from: number;
}) {
  const picture = (
    <SceneryPicture
      scene={scene}
      light={light}
      ahead={at !== from}
      className=""
    />
  );
  return (
    <div
      className={styles.place}
      data-at={at}
      data-is="place"
      style={placeStyle(at - from)}
      aria-hidden
    >
      <div className={styles.view} data-side="before">
        {picture}
      </div>
      <div className={styles.view} data-side="after">
        {picture}
      </div>
      <div className={styles.view}>
        {picture}
        {building && <Building {...building} />}
      </div>
    </div>
  );
}

function Building({
  picture,
  lights,
  width,
  height,
}: NonNullable<Behind["building"]>) {
  const files = lights ? [picture, lights] : [picture];
  return (
    <div
      className={styles.building}
      data-light={lights ? "evening" : "day"}
      style={{ "--wide": width, "--high": height } as CSSProperties}
    >
      {files.map((file) => (
        // They are small already, so nothing has to make them smaller.
        <Image key={file} src={file} alt="" fill unoptimized loading="eager" />
      ))}
    </div>
  );
}
