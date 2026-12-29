"use client";

import { type ReactNode, useOptimistic, useState, useTransition } from "react";
import { frost } from "@/components/kit/day/frost";
import { saved } from "@/components/save-failed";
import { SKIN_TONES } from "@/features/outfits/croquis/croquis";
import type { Person } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { type Figure, figureOf } from "./avatar";
import { BuildRow } from "./build-row";
import styles from "./figure-picker.module.css";
import { HairRow } from "./hair-row";
import { SkinSlider } from "./skin-slider";
import { useSettled } from "./use-settled";

/**
 * Picks how a person is drawn: their build among the others, side by side,
 * and skin and hair on a glass panel under it. Each change shows at once and
 * saves by itself; nothing here has to be filled in.
 *
 * It has no background of its own. In a column with a height, the figures
 * take all the room that is left.
 */
export function FigurePicker({
  name,
  avatar,
  onChange,
  plate,
  foot,
  className,
}: {
  name: string;
  avatar: Person["avatar"];
  onChange: (figure: Figure) => Promise<unknown>;
  /** What stands under their feet, such as a `NameOnPlate`. */
  plate?: ReactNode;
  /** What closes the panel, such as a page's button. */
  foot?: ReactNode;
  className?: string;
}) {
  const [kept, show] = useOptimistic(figureOf(avatar));
  const [, startTransition] = useTransition();
  // What is under the finger, until it has settled and is saved.
  const [moving, setMoving] = useState<Partial<Figure>>({});
  const figure = { ...kept, ...moving };
  const settle = useSettled(() => choose({}));

  function choose(change: Partial<Figure>) {
    settle.cancel();
    setMoving({});
    startTransition(async () => {
      const next = { ...figure, ...change };
      show(next);
      await saved(() => onChange(next));
    });
  }
  function slide(change: Partial<Figure>) {
    setMoving((others) => ({ ...others, ...change }));
    settle.soon();
  }

  return (
    <div className={cn(styles.picker, className)}>
      <BuildRow
        name={name}
        figure={figure}
        // Drawn again when the finger rests, so the slider never waits.
        othersSkin={kept.skin}
        onSlide={(build) => slide({ build })}
      />
      {plate}
      <div className={cn(frost("open"), styles.panel)}>
        <SkinSlider
          skin={figure.skin ?? SKIN_TONES[0]}
          onSlide={(skin) => slide({ skin })}
          onRelease={settle.now}
        />
        <HairRow
          hair={figure.hair}
          skin={kept.skin}
          onChoose={(hair) => choose({ hair })}
        />
        {foot}
      </div>
    </div>
  );
}
