import type { Cut, ShoeStyle } from "./croquis";
import type { AccessoryStyle } from "./extras";

/*
 * What color a kind of piece mostly is. A name without a color, such as
 * "boots", is drawn in it, so nobody stands there half colored in. Change
 * gives it any other. Words that say more than the kind ("trench", "gold")
 * come first, in `USUAL_COLORS`.
 */

const WHITE = "#fbf9f3";
const CREAM = "#efe5d0";
const GRAY = "#9d9a97";
const CHARCOAL = "#4a4847";
const BLACK = "#27221f";
const NAVY = "#232f4c";
const LIGHT_BLUE = "#a8c6e2";
const GREEN = "#1f5a41";
const BURGUNDY = "#6c1f2d";
const CAMEL = "#b98a55";
const BROWN = "#7a5236";
const SAND = "#d3c2a4";
const NUDE = "#e6c7b2";

const SHOES: Partial<Record<ShoeStyle, string>> = {
  sneakers: WHITE,
  hightops: WHITE,
  loafers: BROWN,
  oxfords: BROWN,
  mules: CAMEL,
  slippers: GRAY,
  sandals: CAMEL,
  wedges: CAMEL,
  ankle: BROWN,
  chelsea: BROWN,
  cowboy: BROWN,
  snow: BROWN,
  knee: BROWN,
  rain: GREEN,
  skates: WHITE,
};

/** Glasses, goggles and pearls are not here: they bring a color of their own. */
const ACCESSORIES: Partial<Record<AccessoryStyle, string>> = {
  hat: BROWN,
  "wide-brim": SAND,
  beanie: CHARCOAL,
  "pom-beanie": CHARCOAL,
  balaclava: BLACK,
  trapper: BROWN,
  "cowboy-hat": BROWN,
  "bucket-hat": SAND,
  cap: NAVY,
  beret: BLACK,
  headscarf: BURGUNDY,
  hijab: SAND,
  headband: BLACK,
  "hair-bow": BLACK,
  "hair-clip": BROWN,
  scrunchie: BURGUNDY,
  fascinator: BLACK,
  "swim-cap": NAVY,
  "ski-helmet": BLACK,
  earmuffs: CREAM,
  scarf: BURGUNDY,
  neckerchief: BURGUNDY,
  gaiter: CHARCOAL,
  tie: NAVY,
  "skinny-tie": NAVY,
  "bow-tie": BLACK,
  suspenders: NAVY,
  "pocket-square": WHITE,
  choker: BLACK,
  watch: BROWN,
  gloves: BLACK,
  "opera-gloves": BLACK,
  "fingerless-gloves": CHARCOAL,
  "ski-gloves": BLACK,
  mittens: BURGUNDY,
  "leg-warmers": GRAY,
};

/** The usual color of a piece cut like this, if it has one. */
export function usualColor(cut: Cut): string | undefined {
  switch (cut.draw) {
    case "top":
      if (cut.boned || cut.body) return BLACK;
      return cut.knit || cut.hood ? GRAY : WHITE;
    case "pants":
      return cut.finish !== "sport" &&
        ["micro", "short", "mid", "bermuda"].includes(cut.length)
        ? SAND
        : BLACK;
    case "skirt":
    case "jumpsuit":
    case "garter":
      return BLACK;
    case "dress":
      return cut.knit ? GRAY : BLACK;
    case "set":
      return cut.buttons ? LIGHT_BLUE : GRAY;
    case "swim":
      return NAVY;
    case "outer":
      if (cut.style === "cardigan") return CREAM;
      if (cut.style === "coat" || cut.style === "cape") return CAMEL;
      if (cut.style === "waistcoat") return CHARCOAL;
      return cut.style === "puffer" ? BLACK : NAVY;
    case "shoes":
      return SHOES[cut.style] ?? BLACK;
    case "bag":
      return cut.style === "tote" || cut.style === "bucket" ? CAMEL : BLACK;
    case "socks":
      return GRAY;
    case "tights":
      return BLACK;
    case "bra":
    case "shapewear":
      return NUDE;
    case "briefs":
      return cut.rise === "boxer" ? NAVY : NUDE;
    case "accessory":
      return ACCESSORIES[cut.style];
  }
}
