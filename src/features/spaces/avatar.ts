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
