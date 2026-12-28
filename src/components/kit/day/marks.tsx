import { Check } from "lucide-react";
import type { CSSProperties } from "react";
import styles from "./day.module.css";

// The marks a card or a tile can carry on its corner. The label of the
// thing says the same in words. The pieces here place their own; a screen that
// puts one elsewhere, such as beside a figure on a shelf, says where in `style`.

/** Teal means done or packed. */
export function Tick({ style }: { style?: CSSProperties }) {
  return (
    <span className={styles.tick} style={style} aria-hidden>
      <Check strokeWidth={3.5} />
    </span>
  );
}

/** Red means there is still something to pack. */
export function ToPack({
  count,
  style,
}: {
  count: number;
  style?: CSSProperties;
}) {
  return (
    <span className={styles.tag} style={style} aria-hidden>
      {count} to pack
    </span>
  );
}

/** Which choice of a look something belongs to. Black while it is on. */
export function Letter({
  letter,
  on = false,
  style,
}: {
  letter: string;
  on?: boolean;
  style?: CSSProperties;
}) {
  return (
    <span
      className={styles.letter}
      data-on={on ? "" : undefined}
      style={style}
      aria-hidden
    >
      {letter}
    </span>
  );
}
