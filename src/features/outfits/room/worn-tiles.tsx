"use client";

import type { CSSProperties } from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { PieceTile, pieceLabel } from "@/components/kit/day";
import { DragPiece } from "@/components/kit/motion";
import { cn } from "@/lib/utils";
import { hairName, stylingFor } from "../croquis/croquis";
import { CroquisFigure } from "../croquis/croquis-figure";
import { PiecePicture } from "../croquis/piece-picture";
import { tileKind } from "../worn-pieces";
import { useRoom } from "./dressing";
import { kindNames } from "./names";
import styles from "./worn-tiles.module.css";

/** From head to toe, the way she looks in the mirror. */
const DOWN = [
  "beauty",
  "accessory",
  "layer",
  "dress",
  "top",
  "bottom",
  "under",
  "bag",
  "shoes",
  "extra",
] as const;

/**
 * Her hair and everything she has on, as a column of small pictures. A tap
 * opens the rail at that piece. A red ring and the suitcase of Packing are on
 * what is still to pack. Pulled out sideways a piece can be let go on the bag, to pack it, or on the closet,
 * to take it off. Place it with `className` and tell it how high it may be
 * with `--room`: with many pieces on, the tiles draw together.
 */
export function WornTiles({
  on,
  className,
}: {
  /** What it lies on: the room's curtain, or a landscape. */
  on: "curtain" | "scenery";
  className?: string;
}) {
  const room = useRoom();
  const styling = stylingFor(room.note, room.figure?.hair);
  const hair = hairName(styling.hair?.style ?? "long");
  const pieces = DOWN.flatMap((slot) =>
    room.wearing.filter((piece) => piece.slot === slot),
  );
  const words = kindNames(pieces);
  const wornThere = new Set(
    room.closet.flatMap(({ id, wearing }) => (wearing ? [id] : [])),
  );

  return (
    <section
      aria-label="What’s on"
      className={cn(styles.tiles, className)}
      style={{ "--count": pieces.length + 1 } as CSSProperties}
    >
      <PieceTile
        on={on}
        name={`Hair: ${hair}`}
        word="Hair"
        chosen={room.atHair}
        onClick={room.openHair}
        className={styles.tile}
      >
        <CroquisFigure
          looks={[]}
          crop="face"
          label=""
          className="size-[46px]"
          skin={room.figure?.skin}
          build={room.figure?.build}
          {...styling}
        />
      </PieceTile>
      {pieces.map((piece) => {
        const Icon = iconFor(piece.name, SLOT_ICONS[piece.slot]);
        // Of what is on her when they leave there is nothing to say.
        const packed = wornThere.has(piece.id)
          ? undefined
          : room.packed.includes(piece.id);
        const label = pieceLabel(piece.name, packed);
        return (
          <DragPiece
            key={piece.id}
            id={piece.id}
            type={tileKind(piece.id)}
            axis="y"
            // Locked, all that is left to do with a piece is to pack it.
            onTug={room.locked && packed !== false ? room.refuse : undefined}
            aria-label={room.locked ? label : `${label}. Change it`}
            aria-pressed={piece.id === room.chosen?.id}
            onActivate={() => room.pick(piece.id)}
          >
            <span data-tile={piece.id} className="block">
              <PieceTile
                on={on}
                name={piece.name}
                word={words.get(piece.id)}
                packed={packed}
                chosen={piece.id === room.chosen?.id}
                className={styles.tile}
              >
                <PiecePicture
                  name={piece.name}
                  slot={piece.slot}
                  changes={piece.look}
                  size={46}
                  fallback={<Icon className="size-6" />}
                />
              </PieceTile>
            </span>
          </DragPiece>
        );
      })}
    </section>
  );
}
