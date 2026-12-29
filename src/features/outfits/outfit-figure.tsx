import type { ReactNode } from "react";
import type { Figure } from "@/features/spaces/avatar";
import { stylingFor } from "./croquis/croquis";
import { CroquisFigure } from "./croquis/croquis-figure";
import { lookWith } from "./croquis/details";
import type { Slot } from "./garments";

export type WornPiece = {
  id: string;
  name: string;
  slot: Slot;
  /** What someone changed about how it is drawn. */
  look?: unknown;
  /** Drawn faintly, because another piece is held over it. */
  faded?: boolean;
};

/** The first piece drawn without a color because its name does not say one. */
export function uncoloredPiece(pieces: WornPiece[]): string | null {
  return (
    pieces
      .flatMap((piece) => lookWith(piece.name, piece.slot, piece.look) ?? [])
      .find((look) => !look.colorKnown)?.name ?? null
  );
}

/**
 * What the outfit looks like with everything on. This is the one place that
 * decides how a look is drawn, so the dressing screen does not care how the
 * figure is made. It fills the height it is given and keeps the sketch's
 * shape; anything passed as children is laid over the sketch.
 */
export function OutfitFigure({
  pieces,
  label,
  styling,
  figure,
  withoutLayers = false,
  children,
}: {
  pieces: WornPiece[];
  /** What a screen reader calls the sketch, such as "Saturday dinner outfit". */
  label: string;
  /** The outfit's styling note; hair and lips are read from it. */
  styling?: string | null;
  /** What the wearer looks like. Left out, the usual figure is drawn. */
  figure?: Figure;
  /** Draws the look with the coat off. */
  withoutLayers?: boolean;
  /** Laid over the sketch: touch bands, pointers, buttons beside it. */
  children?: ReactNode;
}) {
  const looks = pieces
    .filter((piece) => !(withoutLayers && piece.slot === "layer"))
    .flatMap((piece) => {
      const look = lookWith(piece.name, piece.slot, piece.look);
      return look ? [{ look, faded: piece.faded }] : [];
    });

  return (
    <div className="relative aspect-[240/560] h-full">
      <CroquisFigure
        looks={looks.map(({ look }) => look)}
        faded={looks.flatMap(({ faded }, place) => (faded ? [place] : []))}
        label={label}
        className="h-full w-full"
        skin={figure?.skin}
        build={figure?.build}
        {...stylingFor(styling ?? "", figure?.hair)}
      />
      {children}
    </div>
  );
}
