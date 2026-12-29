import Image, { type StaticImageData } from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { type Fit, shelvesAcross } from "./fit";
import { Row } from "./row";
import styles from "./wardrobe.module.css";

/** Three widths a wardrobe comes in, in pixels: the style sheet has them too. */
const WIDTHS = { m: 900, l: 1400, xl: 1960 };

/** From this many, a column beside the stage has two bays next to each other. */
export const MANY_DAYS = 4;

/**
 * The bays of a wardrobe, one under the other, or side by side if wide. Where
 * there is room they share out the whole height of the screen.
 */
export function Bays({
  count,
  fit,
  children,
}: {
  count: number;
  fit: Fit;
  children: ReactNode;
}) {
  const sizes = Object.entries(WIDTHS).flatMap(([size, width]) => {
    const across = shelvesAcross(count, fit, width);
    return [
      [`--across-${size}`, across],
      [`--rows-${size}`, Math.ceil(count / across)],
    ];
  });
  return (
    <div className={styles.wardrobe}>
      <div
        className={styles.bays}
        data-long={fit.isLong ? "" : undefined}
        data-days={count >= MANY_DAYS ? "many" : undefined}
        style={
          {
            "--count": count,
            "--looks": fit.looks,
            "--wide-looks": fit.wide,
            "--rows-two": Math.ceil(count / 2),
            ...Object.fromEntries(sizes),
          } as CSSProperties
        }
      >
        {children}
      </div>
    </div>
  );
}

/** One bay: a day, or a part of one, with what stands on its shelf. */
export function Bay({
  id,
  name,
  line,
  object,
  add,
  children,
}: {
  id?: string;
  /** "Friday": a link where there is more to see. */
  name: ReactNode;
  line?: ReactNode;
  /** The picture at the side, of what the day is about. */
  object: StaticImageData | null;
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
      <Row>{children}</Row>
      {add && <div className={styles.add}>{add}</div>}
    </section>
  );
}
