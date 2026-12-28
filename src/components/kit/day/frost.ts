import { cn } from "@/lib/utils";
import styles from "./day.module.css";

export type Frost =
  /** The strip on top. */
  | "strip"
  /** The bar at the bottom. */
  | "bar"
  /** A tray of choices. */
  | "rail"
  /** One piece of clothing. */
  | "tile"
  /** A button on something dark or strongly colored, such as a curtain. */
  | "button"
  /** Something opened, with sentences to read. */
  | "open"
  /** A few words lying straight on the scenery. */
  | "words";

/**
 * The frosted surface for whatever floats on the scenery. It is the theme's
 * `.glass`, thinned so the scenery shows through, with a white edge. Give the
 * element its own corners and padding.
 *
 * Black and gray text are easy to read on all of them. Red and teal words are
 * not, on anything thinner than "open": put those on `frost("words")`.
 *
 * A device that asks for less see-through, or cannot blur, gets plain white.
 */
export function frost(kind: Frost = "bar"): string {
  return cn("glass", styles.frost, styles[kind]);
}

/**
 * For the element that holds an evening or night scene. Everything frosted
 * inside it gets enough more white for gray text to stay easy to read.
 */
export const DARK_SCENE = styles.darkScene;
