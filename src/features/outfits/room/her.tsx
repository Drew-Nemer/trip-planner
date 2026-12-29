"use client";

import { useFlying } from "@/components/kit/motion";
import { FigureZones } from "../figure-zones";
import { slotFor } from "../garments";
import { OutfitFigure } from "../outfit-figure";
import { PlaceForIt, WornPieces } from "../worn-pieces";
import { useRoom } from "./dressing";
import { Nobody } from "./nobody";

/**
 * Her in the look, or her outline while there is none, as she can be dressed:
 * a tap on her opens the rail at that part, and a piece can be pulled off.
 * It fills the height it is given. Goes in the `DropTarget` "stage", in a box
 * with the room's `standProps`.
 */
export function Her({ name }: { name: string }) {
  const room = useRoom();
  /** On their way onto her: she has them on, but they are not there yet. */
  const flying = useFlying();
  const handles = (
    <>
      <FigureZones
        onTap={(zone) => room.open(room.partAt(zone, "tap"))}
        onSwipe={(zone, step) =>
          room.flipRack(room.partAt(zone, "swipe"), step)
        }
      />
      <WornPieces
        pieces={room.liftable}
        onTug={room.locked ? room.refuse : undefined}
        onOpen={(piece) => room.pick(piece.id)}
      />
      <PlaceForIt
        closet={room.closet.map((piece) => ({
          ...piece,
          slot: slotFor(piece),
        }))}
      />
    </>
  );
  if (room.bare)
    return (
      <div className="relative aspect-[240/560] h-full">
        <Nobody label={`${name}: nothing on yet`} />
        {handles}
      </div>
    );
  return (
    <OutfitFigure
      pieces={room.onFigure.filter((piece) => !flying.has(piece.id))}
      label={`${name} look`}
      styling={room.note}
      figure={room.figure}
    >
      {handles}
    </OutfitFigure>
  );
}
