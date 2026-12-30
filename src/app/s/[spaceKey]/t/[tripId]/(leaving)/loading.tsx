import { DarkHouse } from "@/features/leaving/house";
import styles from "@/features/leaving/leaving.module.css";
import { OutlineMark } from "@/features/support/underway";

/** The house in the dark, until it is known where a light is on. */
export default function Loading() {
  return (
    <div className={styles.screen} aria-busy>
      <OutlineMark />
      <output className="sr-only">Loading</output>
      <div className={styles.strip} />
      <DarkHouse />
      <div className={styles.foot}>
        <div className={`${styles.shelf} h-24.5`} />
        <div className={`${styles.main} opacity-60`} />
      </div>
    </div>
  );
}
