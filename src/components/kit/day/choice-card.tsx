import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";
import { frost } from "./frost";
import { choiceLabel } from "./labels";
import { Tick, ToPack } from "./marks";

/**
 * One choice of a look: A, B or C, as a small figure with the one word that
 * sets it apart. The one the figure wears has a black ring and a black
 * letter. A tap shows it. Stack up to three.
 */
export function ChoiceCard({
  letter,
  name,
  toPack,
  chosen,
  children,
  className,
  ...rest
}: {
  letter: string;
  /** What differs, in one word: "Cardigan". */
  name: string;
  /** Pieces still to pack. 0 shows the tick. Leave out where nobody packs. */
  toPack?: number;
  /** The figure wears it now. */
  chosen: boolean;
  /** The whole figure, about 37 by 88 pixels. */
  children: ReactNode;
} & Omit<ComponentProps<"button">, "type" | "name">) {
  return (
    <button
      {...rest}
      type="button"
      aria-pressed={chosen}
      aria-label={choiceLabel(letter, name, toPack)}
      data-chosen={chosen ? "" : undefined}
      className={cn(frost("button"), styles.choice, className)}
    >
      <span className={styles.choicePicture} aria-hidden>
        {children}
      </span>
      <span className={styles.choiceName}>{name}</span>
      <span className={styles.letter} aria-hidden>
        {letter}
      </span>
      {toPack === 0 && <Tick />}
      {toPack !== undefined && toPack > 0 && <ToPack count={toPack} />}
    </button>
  );
}
