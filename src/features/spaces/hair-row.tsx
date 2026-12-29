"use client";

import { useId, useLayoutEffect, useRef } from "react";
import { Rail, RailItem } from "@/components/kit/rail";
import {
  HAIR_STYLES,
  HAIR_TONES,
  type Hair,
  hairName,
} from "@/features/outfits/croquis/croquis";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import styles from "./figure-picker.module.css";

const TONE_NAMES = ["Black", "Brown", "Auburn", "Blonde", "Platinum", "Grey"];

/** Hair as a row of small heads to slide through, its color under them. */
export function HairRow({
  hair,
  skin,
  onChoose,
}: {
  hair: Hair;
  skin?: string;
  onChoose: (hair: Hair) => void;
}) {
  const group = useId();
  const chosen = useRef<HTMLLabelElement>(null);

  // The row starts at the hair they have, however far along that is.
  useLayoutEffect(() => {
    const head = chosen.current;
    const row = head?.closest("ul");
    if (!head || !row) return;
    row.scrollLeft = head.offsetLeft - (row.clientWidth - head.offsetWidth) / 2;
  }, []);

  return (
    <>
      <fieldset className="min-w-0">
        <legend className="sr-only">Hair</legend>
        <Rail label="Hair" className="mt-2">
          {HAIR_STYLES.map((style) => {
            const on = style === hair.style;
            return (
              <RailItem key={style}>
                <label
                  ref={on ? chosen : undefined}
                  className={styles.head}
                  data-on={on ? "" : undefined}
                >
                  <input
                    type="radio"
                    name={`${group}-style`}
                    aria-label={hairName(style)}
                    checked={on}
                    onChange={() => onChoose({ ...hair, style })}
                    className="sr-only"
                  />
                  <CroquisFigure
                    looks={[]}
                    label=""
                    crop="face"
                    skin={skin}
                    hair={{ ...hair, style }}
                  />
                </label>
              </RailItem>
            );
          })}
        </Rail>
      </fieldset>
      <fieldset className="mt-1.5 flex min-w-0 justify-center">
        <legend className="sr-only">Hair color</legend>
        {HAIR_TONES.map((tone, index) => (
          <label
            key={tone}
            className={styles.tone}
            data-on={tone === hair.color ? "" : undefined}
          >
            <input
              type="radio"
              name={`${group}-color`}
              aria-label={`${TONE_NAMES[index]} hair`}
              checked={tone === hair.color}
              onChange={() => onChoose({ ...hair, color: tone })}
              className="sr-only"
            />
            <span style={{ backgroundColor: tone }} />
          </label>
        ))}
      </fieldset>
    </>
  );
}
