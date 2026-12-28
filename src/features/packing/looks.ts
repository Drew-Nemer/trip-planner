import {
  isWornIn,
  type Mark,
  pieceIsFor,
  shownChoice,
} from "@/features/outfits/choices";
import type { Outfit, PackingItem } from "@/lib/database.types";

type Worn = { outfit_id: string; packing_item_id: string; choices: Mark };

/**
 * What a thing is for, a name per look that needs it: "Dinner", or "Dinner C"
 * when only that choice of the look wears it.
 */
export function looksWearing(
  itemId: string,
  links: { outfits: Pick<Outfit, "id" | "name">[]; items: Worn[] },
): { id: string; name: string }[] {
  return links.items
    .filter((link) => link.packing_item_id === itemId)
    .flatMap(({ outfit_id, choices }) => {
      const look = links.outfits.find(({ id }) => id === outfit_id);
      return look ? { id: look.id, name: pieceIsFor(look.name, choices) } : [];
    });
}

/**
 * What one figure wears. A look with choices has a coat for each of them, so
 * it is the pieces of the choice picked for the day, or else of A.
 */
export function dressedIn(
  outfit: Pick<Outfit, "id" | "chosen_choice" | "choice_count">,
  items: PackingItem[],
  links: { items: Worn[] },
): PackingItem[] {
  const choice = shownChoice(outfit);
  return links.items
    .filter(
      (link) => link.outfit_id === outfit.id && isWornIn(link.choices, choice),
    )
    .flatMap(
      (link) => items.find((item) => item.id === link.packing_item_id) ?? [],
    );
}

/** A look with at least one piece in a bag, and how much of it is packed. */
export type LookInBag = {
  id: string;
  name: string;
  /** Its pieces that are in this bag, or meant for it. */
  here: string[];
  /**
   * Its pieces still to pack, in whichever bag they go. A look is only
   * complete once all of it is packed, so half of it being in another bag
   * that is not packed yet still counts.
   */
  missing: string[];
};

/**
 * Which looks a bag holds and what is missing from each, looks with something
 * missing first. `bagId` null is the things that are in no bag yet. `items`
 * is the whole trip, `packed` being the tick for the way being packed for.
 */
export function looksInBag(
  bagId: string | null,
  items: Pick<PackingItem, "id" | "bag_id" | "packed">[],
  links: {
    outfits: { id: string; name: string }[];
    items: { outfit_id: string; packing_item_id: string }[];
  },
): LookInBag[] {
  const byId = new Map(items.map((item) => [item.id, item]));
  return links.outfits
    .map(({ id, name }) => {
      const pieces = links.items
        .filter((link) => link.outfit_id === id)
        .flatMap((link) => byId.get(link.packing_item_id) ?? []);
      return {
        id,
        name,
        here: pieces.filter((p) => p.bag_id === bagId).map((p) => p.id),
        missing: pieces.filter((p) => !p.packed).map((p) => p.id),
      };
    })
    .filter((look) => look.here.length > 0)
    .sort(
      (a, b) => Number(b.missing.length > 0) - Number(a.missing.length > 0),
    );
}

/**
 * Whether every piece of a look is packed for the way there, those of all its
 * choices included. It goes by the saved tick, never by `forLeg`, so packing
 * to go home changes nothing. A look with nothing in it is not packed.
 */
export function everyPiecePacked(
  outfitId: string,
  items: Pick<PackingItem, "id" | "packed">[],
  links: { items: { outfit_id: string; packing_item_id: string }[] },
): boolean {
  const pieces = links.items
    .filter((link) => link.outfit_id === outfitId)
    .flatMap(
      (link) => items.find((item) => item.id === link.packing_item_id) ?? [],
    );
  return pieces.length > 0 && pieces.every((piece) => piece.packed);
}
