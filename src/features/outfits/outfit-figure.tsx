import { SLOT_VALUES, SLOTS, type Slot } from "./garments";

export type WornPiece = { id: string; name: string; slot: Slot };

/**
 * What the outfit looks like with everything on. This is the one place that
 * decides how a look is shown, so the dressing screen does not care whether
 * it is a list or a drawing.
 */
export function OutfitFigure({ pieces }: { pieces: WornPiece[] }) {
  if (pieces.length === 0) {
    return (
      <p className="m-auto max-w-56 text-center text-sm text-muted">
        Nothing on yet. Tap a piece below to put it on.
      </p>
    );
  }
  return (
    <ol aria-label="Wearing" className="m-auto w-full max-w-xs space-y-1.5">
      {SLOT_VALUES.filter((slot) =>
        pieces.some((piece) => piece.slot === slot),
      ).map((slot) => (
        <li
          key={slot}
          className="grid grid-cols-[6rem_1fr] items-baseline gap-2"
        >
          <span className="text-right text-xs font-medium text-muted">
            {SLOTS[slot]}
          </span>
          <span className="font-display text-lg leading-snug">
            {pieces
              .filter((piece) => piece.slot === slot)
              .map((piece) => piece.name)
              .join(", ")}
          </span>
        </li>
      ))}
    </ol>
  );
}
