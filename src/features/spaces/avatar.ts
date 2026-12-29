import {
  BUILDS_OFFERED,
  type Build,
  HAIR_STYLES,
  type Hair,
} from "@/features/outfits/croquis/croquis";
import type { Person } from "@/lib/database.types";

/** What the figure wears on its head until someone says otherwise. */
const USUAL_HAIR: Hair = { style: "long", color: "#4a3024" };
const COLOR = /^#[0-9a-f]{6}$/i;

export type Figure = { skin?: string; build?: Build; hair: Hair };

/**
 * A person's saved avatar as something the sketch can draw. Anything missing
 * or not understood falls back to the usual figure, so an avatar saved by an
 * older or newer version of the app never breaks a drawing.
 */
export function figureOf(avatar: Person["avatar"]): Figure {
  const style = HAIR_STYLES.find((known) => known === avatar?.hair?.style);
  const color = avatar?.hair?.color;
  return {
    skin: avatar?.skin && COLOR.test(avatar.skin) ? avatar.skin : undefined,
    build: BUILDS_OFFERED.find((known) => known === avatar?.build),
    hair: {
      style: style ?? USUAL_HAIR.style,
      color: color && COLOR.test(color) ? color : USUAL_HAIR.color,
    },
  };
}

/** Hair for people who are added by name alone, one after the other. */
const NEXT_HAIR: Hair[] = [
  { style: "short", color: "#221d1c" },
  { style: "bob", color: "#dcbd7c" },
  { style: "curly", color: "#a8502e" },
  { style: "bun", color: "#221d1c" },
  { style: "wavy", color: "#dcbd7c" },
  { style: "pixie", color: "#4a3024" },
];

/**
 * Hair nobody in the household has yet, for someone new. Nothing is guessed
 * from a name: it only tells two figures apart until they pick their own.
 */
export function freshHair(taken: Hair[]): Hair {
  const isTaken = ({ style, color }: Hair) =>
    taken.some((hair) => hair.style === style && hair.color === color);
  return (
    NEXT_HAIR.find((hair) => !isTaken(hair)) ??
    NEXT_HAIR[taken.length % NEXT_HAIR.length]
  );
}
