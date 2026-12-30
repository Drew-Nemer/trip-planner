import Image, { type StaticImageData } from "next/image";
import type { CSSProperties, ReactNode } from "react";
import type { CarryShelf } from "./carry";
import { CarryLooks, ShelfBox } from "./carry-looks";
import { type Fit, needs, shelvesAcross } from "./fit";
import { Row } from "./row";
import type { Stand } from "./shelves";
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
  carry,
  children,
}: {
  count: number;
  fit: Fit;
  /** What stands where, for looks to be carried from one to another. */
  carry?: { spaceKey: string; shelves: CarryShelf[] };
  children: ReactNode;
}) {
  const sizes = Object.entries(WIDTHS).flatMap(([size, width]) => {
    const across = shelvesAcross(count, fit, width);
    return [
      [`--across-${size}`, across],
      [`--rows-${size}`, Math.ceil(count / across)],
    ];
  });
  const bays = {
    className: styles.bays,
    "data-long": fit.isLong ? "" : undefined,
    "data-days": count >= MANY_DAYS ? "many" : undefined,
    style: {
      "--count": count,
      "--looks": fit.looks,
      "--wide-looks": fit.wide,
      "--rows-two": Math.ceil(count / 2),
      ...Object.fromEntries(sizes),
    } as CSSProperties,
  };
  return (
    <div className={styles.wardrobe}>
      {carry ? (
        <CarryLooks {...carry} {...bays}>
          {children}
        </CarryLooks>
      ) : (
        <div {...bays}>{children}</div>
      )}
    </div>
  );
}

/** One bay: a day, or a part of one, with what stands on its shelf. */
export function Bay({
  id,
  name,
  line,
  object,
  besideLook,
  shelf,
  add,
  children,
}: {
  id?: string;
  /** "Friday": a link where there is more to see. */
  name: ReactNode;
  line?: ReactNode;
  /** The picture at the side, of what the day is about. */
  object: StaticImageData | null;
  /**
   * The looks on this shelf, when `AtFeet` has the picture by one of them.
   * It is only at the side where there is no room for that.
   */
  besideLook?: Stand[];
  /** What it is for a look that is carried to it. */
  shelf?: CarryShelf;
  /** The button that puts another look here. */
  add?: ReactNode;
  /** `LookStand`s and `EmptyStand`s. */
  children: ReactNode;
}) {
  return (
    <ShelfBox
      shelf={shelf?.id ?? ""}
      takes={shelf?.takes ?? []}
      id={id}
      className={styles.bay}
      style={besideLook && ({ "--needs": needs(besideLook) } as CSSProperties)}
    >
      <header className={styles.day}>
        <h2 className={styles.dayName}>{name}</h2>
        {line && <p className={styles.dayLine}>{line}</p>}
      </header>
      {object && (
        <Image
          src={object}
          alt=""
          className={styles.object}
          data-spare={besideLook && ""}
        />
      )}
      <Row>{children}</Row>
      {add && <div className={styles.add}>{add}</div>}
    </ShelfBox>
  );
}

/** The picture of what a look is for, on the shelf right before that look. */
export const AtFeet = ({ object }: { object: StaticImageData }) => (
  <li className={styles.atFeet} aria-hidden>
    <Image src={object} alt="" />
  </li>
);
