"use client";

import { slotFor } from "@/features/outfits/garments";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import type { OutfitLinks } from "@/features/outfits/queries";
import { figureOf } from "@/features/spaces/avatar";
import type { Outfit, PackingItem, Person } from "@/lib/database.types";
import { dressedIn } from "../looks";

/**
 * A look from the head to the shoulders, enough to tell which one it is. It
 * fills the width of whatever holds it and is cut off at the bottom.
 */
export function LookFigure({
  outfit,
  items,
  links,
  people,
  className = "h-70 lg:h-104",
}: {
  outfit: Outfit;
  /** Everything on the trip's list, which its pieces are found in. */
  items: PackingItem[];
  links: OutfitLinks;
  people: Person[];
  /** The height of the whole figure, of which the top is seen. */
  className?: string;
}) {
  const wearer = people.find((person) => person.id === outfit.person_id);
  return (
    // No width of its own, so what is wider than its holder is cut on both
    // sides and the head stays in the middle.
    <span className={`flex w-0 justify-center ${className}`}>
      <OutfitFigure
        pieces={dressedIn(outfit, items, links).map((piece) => ({
          id: piece.id,
          name: piece.name,
          slot: slotFor(piece),
          look: piece.look,
        }))}
        label={`${outfit.name} outfit`}
        styling={outfit.styling}
        figure={wearer ? figureOf(wearer.avatar) : undefined}
      />
    </span>
  );
}
