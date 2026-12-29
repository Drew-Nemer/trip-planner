import type { OwnerMark } from "./owners";
import styles from "./room.module.css";

/** A small sewn label on the lower edge of a thing. */
export function OwnerLabel({ mark }: { mark?: OwnerMark }) {
  return (
    mark && (
      <span
        aria-hidden
        className={styles.ownerLabel}
        style={{ background: mark.color }}
      >
        {mark.letters}
      </span>
    )
  );
}
