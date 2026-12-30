import type { ReactNode } from "react";
import styles from "./nobody.module.css";

/**
 * Her outline in a warm light, while nothing is chosen for her to wear. As
 * large as `OutfitFigure` would be: it fills the height it is given.
 */
export function Nobody({
  label,
  children,
}: {
  label: string;
  /** What can be taken hold of on her. */
  children?: ReactNode;
}) {
  return (
    <div className="relative aspect-[240/560] h-full">
      <span aria-hidden className={styles.glow} />
      <svg
        role="img"
        aria-label={label}
        viewBox="0 0 80 174"
        className={styles.outline}
      >
        <path d="M40 3.5c5.6 0 9 4.6 9 11 0 5.4-2.4 9.6-5.4 11.7v5.3c0 1.4 1 2.2 2.6 2.7l9.3 3c3 1 4.2 3 4.8 6.8l3.2 24.5 2.5 22c.3 3-3.6 3.8-4.4 1l-4.8-21.5-3-17c-.2 6-1.5 11.5-1.7 16 .3 6 2.3 11.5 2.4 19l-2.6 34-1.6 37.5c0 3.3.5 6.5 0 8.5-.6 2-4.4 2-5 0l-2.3-10-1.8-36L40 98l-1.2 24-1.8 36-2.3 10c-.6 2-4.4 2-5 0-.5-2 0-5.2 0-8.5l-1.6-37.5-2.6-34c.1-7.5 2.1-13 2.4-19-.2-4.5-1.5-10-1.7-16l-3 17-4.8 21.5c-.8 2.8-4.7 2-4.4-1l2.5-22 3.2-24.5c.6-3.8 1.8-5.8 4.8-6.8l9.3-3c1.6-.5 2.6-1.3 2.6-2.7v-5.3c-3-2.1-5.4-6.3-5.4-11.7 0-6.4 3.4-11 9-11Z" />
      </svg>
      {children}
    </div>
  );
}
