import type { Look } from "./croquis/croquis";
import { type Changes, lookWith } from "./croquis/details";
import { EXTRAS, MANY } from "./croquis/extras";
import type { Slot } from "./garments";

/** A piece as far as wearing it with others goes. */
type Worn = { name: string; slot: Slot; look?: Changes | null };

/** Parts where putting one piece on takes the other off. */
export const ONE_AT_A_TIME: ReadonlySet<Slot> = new Set([
  "layer",
  "dress",
  "top",
  "bottom",
  "shoes",
  "bag",
]);

type LayerKind = "vest" | "cardigan" | "hoodie" | "blazer" | "jacket" | "coat";

/** What each kind of layer can go under. */
const GOES_UNDER: Record<LayerKind, readonly LayerKind[]> = {
  vest: ["cardigan", "hoodie", "blazer", "jacket", "coat"],
  cardigan: ["jacket", "coat"],
  hoodie: ["jacket", "coat"],
  blazer: ["coat"],
  jacket: [],
  coat: [],
};

function layerKind(look: Look | null): LayerKind {
  if (look?.draw === "top") return look.sleeve === "none" ? "vest" : "hoodie";
  if (look?.draw !== "outer") return "jacket";
  switch (look.style) {
    case "waistcoat":
      return "vest";
    case "cardigan":
    case "blazer":
    case "jacket":
      return look.style;
    default:
      return "coat";
  }
}

const isShirt = (look: Look | null) =>
  look?.draw === "top" && look.neck === "collar" && !look.knit;
/** Pulled on over a shirt: a sweater whose neck leaves room for a collar. */
const goesOverShirt = (look: Look | null) =>
  look?.draw === "top" &&
  look.knit &&
  (look.neck === "v" || look.neck === "crew");
const isSportsBra = ({ name }: Worn) => /sports? bra/i.test(name);

/**
 * Whether putting on one piece takes the other off. Most parts hold one piece.
 * A waistcoat goes under a blazer and a blazer under a coat, a sweater goes
 * over a shirt, and a hat makes room for another hat but not for a scarf.
 */
export function takesPlaceOf(on: Worn, off: Worn): boolean {
  if (on.slot !== off.slot) return false;
  const [next, now] = [on, off].map((piece) =>
    lookWith(piece.name, piece.slot, piece.look),
  );
  if (on.slot === "accessory") {
    if (next?.draw !== "accessory" || now?.draw !== "accessory") return false;
    const place = EXTRAS[next.style].place;
    return place === EXTRAS[now.style].place && !MANY.has(place);
  }
  if (!ONE_AT_A_TIME.has(on.slot)) return false;
  if (on.slot === "layer") {
    const [a, b] = [layerKind(next), layerKind(now)];
    return !GOES_UNDER[a].includes(b) && !GOES_UNDER[b].includes(a);
  }
  if (on.slot === "top")
    return !(
      (isShirt(next) && goesOverShirt(now)) ||
      (isShirt(now) && goesOverShirt(next)) ||
      isSportsBra(on) !== isSportsBra(off)
    );
  return true;
}

/**
 * A suit, or a top and jeans: clothes for her whole, so nothing of a dress
 * should show under them. A jacket and leggings can still go with a dress.
 */
function dressesHer(pieces: readonly Worn[]): boolean {
  const has = (slot: Slot) => pieces.some((piece) => piece.slot === slot);
  const legs = pieces.filter(({ slot }) => slot === "bottom");
  if (has("dress") || legs.length === 0) return false;
  return (
    has("top") ||
    (has("layer") && legs.some(({ name }) => !/legging/i.test(name)))
  );
}

/** What comes off when these pieces go on her together. */
export function takenOffBy<T extends Worn>(
  pieces: readonly Worn[],
  wearing: readonly T[],
): T[] {
  const whole = dressesHer(pieces);
  return wearing.filter(
    (worn) =>
      (whole && worn.slot === "dress") ||
      pieces.some((piece) => takesPlaceOf(piece, worn)),
  );
}
