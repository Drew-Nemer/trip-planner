import styles from "./room.module.css";

/** A hanger behind the shoulders of what hangs on it, its hook on the rail. */
export function Hanger() {
  return (
    <svg
      viewBox="0 0 72 34"
      aria-hidden="true"
      className={styles.hanger}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M36 20v-5c0-2.5 5-3.5 5-7.5a5 5 0 0 0-10 0"
        stroke="#6d6a68"
        strokeWidth="2.2"
      />
      <path d="M36 19 5 31h62Z" stroke="#8a5a34" strokeWidth="4" />
    </svg>
  );
}
