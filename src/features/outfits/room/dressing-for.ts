import "server-only";
import {
  moveItems,
  restoreItems,
  setPackedMany,
} from "@/features/packing/actions";
import { figureOf } from "@/features/spaces/avatar";
import type { Bag, Outfit, PackingItem, Person } from "@/lib/database.types";
import {
  addPieces,
  forgetPieces,
  keepBothChoices,
  makeChoiceFirst,
  removeOutfitChoice,
  restoreChoices,
  setLocked,
  setStyling,
  swapPieces,
} from "../actions";
import { setPieceLook } from "../look-actions";
import type { OutfitLinks } from "../queries";
import { isWorn } from "../wearable";
import type { Occasion } from "./for-plan";

/**
 * Everything `<Dressing>` needs for one outfit, from what a trip's pages read
 * anyway: what there is to wear, what is on, how she looks, and how each
 * change is saved.
 */
export function dressingFor({
  spaceKey,
  outfit,
  links,
  packingItems,
  bags,
  people,
  occasion,
  elsewhere,
}: {
  spaceKey: string;
  outfit: Outfit;
  links: Pick<OutfitLinks, "items">;
  packingItems: PackingItem[];
  /** The bags that come on the trip, in the order they are offered. */
  bags: Bag[];
  people: Person[];
  /** What the look is for, where an empty one should begin with that. */
  occasion?: Occasion | null;
  /** When she wears a piece in her other looks, from `wornElsewhere`. */
  elsewhere?: Record<string, string[]>;
}) {
  const wearer = people.find((person) => person.id === outfit.person_id);
  const inLook = links.items.filter((link) => link.outfit_id === outfit.id);
  return {
    // An outfit for nobody in particular can draw on everyone's clothes.
    closet: packingItems.filter(
      (item) =>
        (!wearer || item.person_id === wearer.id || item.person_id === null) &&
        // Whatever was put in the look by name stays in it.
        (isWorn(item) ||
          inLook.some((link) => link.packing_item_id === item.id)),
    ),
    look: {
      count: outfit.choice_count,
      chosen: outfit.chosen_choice,
      pieces: inLook.map(({ packing_item_id, choices }) => ({
        packing_item_id,
        choices,
      })),
    },
    locked: outfit.locked,
    bags,
    wearerId: wearer?.id ?? null,
    styling: outfit.styling,
    figure: wearer && figureOf(wearer.avatar),
    occasion,
    elsewhere,
    onSwap: swapPieces.bind(null, spaceKey, outfit.id),
    onAdd: addPieces.bind(null, spaceKey, outfit.id),
    onForget: forgetPieces.bind(null, spaceKey, outfit.id),
    onKeepBoth: keepBothChoices.bind(null, spaceKey, outfit.id),
    onMakeFirst: makeChoiceFirst.bind(null, spaceKey, outfit.id),
    onRemoveChoice: removeOutfitChoice.bind(null, spaceKey, outfit.id),
    onRestore: restoreChoices.bind(null, spaceKey, outfit.id),
    onLock: setLocked.bind(null, spaceKey, outfit.id),
    onPack: setPackedMany.bind(null, spaceKey),
    onPutIn: moveItems.bind(null, spaceKey, outfit.trip_id),
    onPutBack: restoreItems.bind(null, spaceKey),
    onStyling: setStyling.bind(null, spaceKey, outfit.id),
    onLook: setPieceLook.bind(null, spaceKey),
  };
}
