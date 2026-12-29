import type { ReactNode } from "react";
import styles from "./scene.module.css";

/** The sky of a scene page, until it is known which scene it is. */
export function SceneLoading({ children }: { children?: ReactNode }) {
  return (
    <main className={styles.page} aria-busy>
      <div className={styles.backdrop} aria-hidden />
      {children}
      <output className="sr-only">Loading</output>
    </main>
  );
}
