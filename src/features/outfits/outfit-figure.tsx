import type { ReactNode } from "react";
import type { Figure } from "@/features/spaces/avatar";
import { lookFor, stylingFor } from "./croquis/croquis";
import { CroquisFigure } from "./croquis/croquis-figure";
import { SLOT_VALUES, SLOTS, type Slot } from "./garments";

export type WornPiece = { id: string; name: string; slot: Slot };

/**
 * What the outfit looks like with everything on: the sketch, with the names
 * beside it. This is the one place that decides how a look is shown, so the
 * dressing screen does not care how the figure is drawn.
 */
export function OutfitFigure({
  pieces,
  label,
  styling,
  figure,
  withoutLayers = false,
  overlay,
}: {
  pieces: WornPiece[];
  /** What a screen reader calls the sketch, such as "Saturday dinner outfit". */
  label: string;
  /** The outfit's styling note; hair and lips are read from it. */
  styling?: string | null;
  /** What the wearer looks like. Left out, the usual figure is drawn. */
  figure?: Figure;
  /** Draws the look with the coat off. The list still names it. */
  withoutLayers?: boolean;
  /** Laid exactly over the sketch, for touches on the figure itself. */
  overlay?: ReactNode;
}) {
  const looks = pieces
    .filter((piece) => !(withoutLayers && piece.slot === "layer"))
    .flatMap((piece) => lookFor(piece.name, piece.slot) ?? []);
  const uncolored = looks.find((look) => !look.colorKnown);

  return (
    <div className="flex w-full items-stretch gap-3">
      <div className="relative h-full shrink-0">
        <CroquisFigure
          looks={looks}
          label={label}
          className="h-full w-auto"
          skin={figure?.skin}
          build={figure?.build}
          {...stylingFor(styling ?? "", figure?.hair)}
        />
        {overlay}
      </div>
      {pieces.length === 0 ? (
        <p className="m-auto max-w-40 text-center text-sm text-muted-foreground">
          {overlay
            ? "Nothing on yet. Swipe across the figure, or tap a piece below."
            : "Nothing on yet. Tap a piece below to put it on."}
        </p>
      ) : (
        <div className="my-auto min-w-0 flex-1 overflow-y-auto">
          <ol aria-label="Wearing" className="space-y-1.5">
            {SLOT_VALUES.filter((slot) =>
              pieces.some((piece) => piece.slot === slot),
            ).map((slot) => (
              <li key={slot}>
                <span className="block text-xs font-medium text-muted-foreground">
                  {SLOTS[slot]}
                </span>
                <span className="font-display leading-snug">
                  {pieces
                    .filter((piece) => piece.slot === slot)
                    .map((piece) => piece.name)
                    .join(", ")}
                </span>
              </li>
            ))}
          </ol>
          {uncolored && (
            <p className="mt-2 text-xs text-muted-foreground">
              Add a color to a name, like “black {uncolored.name.toLowerCase()}
              ”, to see it colored in.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
