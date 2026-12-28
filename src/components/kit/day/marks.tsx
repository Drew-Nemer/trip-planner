import { Check } from "lucide-react";
import styles from "./day.module.css";

// The two marks a card or a tile can carry on its corner. The label of the
// thing says the same in words.

/** Teal means done or packed. */
export function Tick() {
  return (
    <span className={styles.tick} aria-hidden>
      <Check strokeWidth={3.5} />
    </span>
  );
}

/** Red means there is still something to pack. */
export function ToPack({ count }: { count: number }) {
  return (
    <span className={styles.tag} aria-hidden>
      {count} to pack
    </span>
  );
}
