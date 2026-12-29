"use client";

import { GhostFigure } from "@/features/outfits/ghost-figure";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { useLooks } from "@/features/outfits/pick-look/looks-here";
import { figureOf } from "@/features/spaces/avatar";
import { MOST_STANDING } from "./row-style";

/**
 * Whoever wears these outfits, standing with their feet at the bottom of
 * whatever this is placed in. An outfit nobody has dressed yet is an outline.
 */
export function Stands({
  outfits,
  className = "h-24",
}: {
  /** Ids of outfits. */
  outfits: string[];
  /** Sets the height; the width follows. */
  className?: string;
}) {
  const { looks, people } = useLooks();
  const shown = outfits
    .flatMap((id) => looks.find(({ outfit }) => outfit.id === id) ?? [])
    .slice(0, MOST_STANDING);
  return (
    <span className="flex items-end" aria-hidden>
      {shown.map(({ outfit, pieces }) => {
        const wearer = people.find(({ id }) => id === outfit.person_id);
        return (
          <span
            key={outfit.id}
            className={`relative block aspect-[240/560] not-first:-ml-4 ${className}`}
          >
            <span className="absolute inset-x-0.5 -bottom-1 h-3 rounded-[50%] bg-[radial-gradient(closest-side,rgb(30_30_70/0.4),transparent)]" />
            {pieces.length > 0 ? (
              <OutfitFigure
                pieces={pieces}
                label={outfit.name}
                styling={outfit.styling}
                figure={wearer && figureOf(wearer.avatar)}
              />
            ) : (
              <GhostFigure className="relative h-full opacity-60" />
            )}
          </span>
        );
      })}
    </span>
  );
}
