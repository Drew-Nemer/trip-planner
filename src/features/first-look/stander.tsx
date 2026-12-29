import type { ReactNode } from "react";
import type { Look } from "@/features/outfits/croquis/croquis";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import type { Figure } from "@/features/spaces/avatar";
import { cn } from "@/lib/utils";
import styles from "./scene.module.css";

/**
 * Someone standing in the scenery, as tall as the room allows and never
 * taller than `tall`. Nobody stands there undressed: without a look of
 * their own they are in the plain clothes the caller passes.
 */
export function Stander({
  looks,
  figure,
  label = "",
  tall,
  className,
}: {
  looks: readonly Look[];
  figure: Figure;
  /** What a screen reader says. Empty when their name stands beside them. */
  label?: string;
  /** In pixels, for a phone of the usual size. */
  tall: number;
  className?: string;
}) {
  return (
    <span
      className={cn(styles.stander, className)}
      style={{ "--tall": `${tall}px` } as React.CSSProperties}
    >
      <CroquisFigure looks={looks} label={label} {...figure} />
    </span>
  );
}

/** A name under someone's feet, or under a pet. */
export function Plate({
  chosen = false,
  className,
  children,
}: {
  chosen?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(styles.plate, className)}
      data-chosen={chosen ? "" : undefined}
    >
      {children}
    </span>
  );
}
