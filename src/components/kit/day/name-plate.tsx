import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import styles from "./day.module.css";

/**
 * The name of what stands on a shelf, hanging on the shelf's edge: a look's
 * name, or its plan's when the look has none.
 *
 * It is only the plate. The look above it is the button, and carries the whole
 * name in its label, because a long one is cut off here.
 */
export function NamePlate({
  empty = false,
  children,
  className,
}: {
  /** Nothing is chosen for this plan yet. */
  empty?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(styles.plate, className)}
      data-empty={empty ? "" : undefined}
    >
      {children}
    </span>
  );
}
