import { Check } from "lucide-react";
import styles from "./day.module.css";

/** Teal means done or packed. The label of the thing says so in words. */
export function Tick() {
  return (
    <span className={styles.tick} aria-hidden>
      <Check strokeWidth={3.5} />
    </span>
  );
}
