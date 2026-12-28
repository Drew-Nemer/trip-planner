import { Check } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import styles from "./day.module.css";

// The marks a card or a tile can carry on its corner. The label of the
// thing says the same in words. The pieces here place their own; a screen that
// puts one elsewhere, such as beside a figure on a shelf, says where in `style`.

/**
 * What is still to pack, shown as itself: the small drawing of each piece in a
 * red ring. Three at most; the label says how many there are. What is packed
 * carries no mark at all.
 */
export function Missing({
  children,
  style,
}: {
  /** `svg` drawings, 20 pixels each. */
  children: ReactNode;
  style?: CSSProperties;
}) {
  return (
    <span className={styles.missing} style={style} aria-hidden>
      {children}
    </span>
  );
}

/** @deprecated What is packed or done carries no mark. Use `Missing`. */
export function Tick({ style }: { style?: CSSProperties }) {
  return (
    <span className={styles.tick} style={style} aria-hidden>
      <Check strokeWidth={3.5} />
    </span>
  );
}

/** For what is still to pack where there is no drawing to show: `Missing`. */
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
