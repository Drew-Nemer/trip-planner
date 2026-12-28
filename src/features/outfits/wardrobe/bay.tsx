import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import styles from "./wardrobe.module.css";

/** The bays of a wardrobe, one under the other, or side by side if wide. */
export function Bays({ children }: { children: ReactNode }) {
  return (
    <div className={styles.wardrobe}>
      <div className={styles.bays}>{children}</div>
    </div>
  );
}

/** One bay: a day, or a part of one, with what stands on its shelf. */
export function Bay({
  id,
  name,
  line,
  object,
  many = false,
  add,
  children,
}: {
  id?: string;
  /** "Friday": a link where there is more to see. */
  name: ReactNode;
  line?: ReactNode;
  /** The picture at the side, of what the day is about. */
  object: StaticImageData | null;
  /** More stand here than fit beside each other. */
  many?: boolean;
  /** The button that puts another look here. */
  add?: ReactNode;
  /** `LookStand`s and `EmptyStand`s. */
  children: ReactNode;
}) {
  return (
    <section id={id} className={styles.bay}>
      <header className={styles.day}>
        <h2 className={styles.dayName}>{name}</h2>
        {line && <p className={styles.dayLine}>{line}</p>}
      </header>
      {object && <Image src={object} alt="" className={styles.object} />}
      <ul className={styles.row} data-many={many ? "" : undefined}>
        {children}
      </ul>
      {add && <div className={styles.add}>{add}</div>}
    </section>
  );
}
