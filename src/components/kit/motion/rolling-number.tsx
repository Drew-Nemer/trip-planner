"use client";

import { useState } from "react";
import { cn } from "@/lib/utils";
import { rollCells } from "./logic";
import styles from "./motion.module.css";

/**
 * A number that rolls when it changes: "9 of 21 packed" becoming 10. Only
 * the digits that changed move. Going up, the old digit leaves upward and the
 * new one comes up behind it; going down, the other way. Digits keep one
 * width, so the words around the number never shift, and nothing is blurred.
 *
 * A screen reader gets the plain number. Put `aria-live` on the sentence
 * around it if the change should be read out.
 */
export function RollingNumber({
  value,
  format,
  className,
}: {
  value: number;
  /** How to write the number, for example with a thousands comma. */
  format?: (value: number) => string;
  className?: string;
}) {
  const text = format ? format(value) : String(value);
  const [shown, setShown] = useState({
    value,
    text,
    previous: text,
    dir: "up" as "up" | "down",
  });
  // A new number: remember the one it replaces, and which way it went.
  if (shown.text !== text) {
    setShown({
      value,
      text,
      previous: shown.text,
      dir: value >= shown.value ? "up" : "down",
    });
  }

  return (
    <span className={cn(styles.roll, className)}>
      <span className="sr-only">{shown.text}</span>
      <span aria-hidden="true">
        {rollCells(shown.previous, shown.text).map((cell) => (
          <span key={cell.key} className={styles.rollCell}>
            <span
              key={cell.char}
              className={styles.rollIn}
              data-dir={cell.was !== null || cell.isNew ? shown.dir : undefined}
            >
              {cell.char}
            </span>
            {cell.was !== null && (
              <span
                key={`was-${cell.was}`}
                className={styles.rollOut}
                data-dir={shown.dir}
              >
                {cell.was}
              </span>
            )}
          </span>
        ))}
      </span>
    </span>
  );
}
