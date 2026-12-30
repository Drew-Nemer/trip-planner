import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./motion.module.css";

/**
 * The dock: the tray of pieces under the figure, or the icon rail on a
 * computer. Under a pointer the piece grows and lifts a little and its two
 * neighbours grow less, so the row swells like a wave as the pointer passes.
 * The keyboard's focus does the same. A phone has no pointer, so nothing
 * swells there and the row simply scrolls sideways.
 *
 * It is a list: put each piece in a `DockItem`. To let pieces be pulled out
 * and dropped somewhere, make each one a `DragPiece` inside a `DragArea`.
 */
export function Dock({
  label,
  orientation = "horizontal",
  children,
  className,
}: {
  /** What the row holds, for screen readers: "Tops". */
  label: string;
  orientation?: "horizontal" | "vertical";
  children: ReactNode;
  className?: string;
}) {
  return (
    <ul
      aria-label={label}
      data-orientation={orientation}
      className={cn(styles.dock, className)}
    >
      {children}
    </ul>
  );
}

export function DockItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return <li className={cn(styles.dockItem, className)}>{children}</li>;
}
