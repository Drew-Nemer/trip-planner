"use client";

import { Luggage, Undo2 } from "lucide-react";
import type { CSSProperties } from "react";
import { Hanger, iconFor, SLOT_ICONS } from "@/components/icons";
import { PieceTile } from "@/components/kit/day";
import { SlideTile, type TileSlide } from "@/components/kit/motion";
import { cn } from "@/lib/utils";
import { hairName, stylingFor } from "../croquis/croquis";
import { CroquisFigure } from "../croquis/croquis-figure";
import { PiecePicture } from "../croquis/piece-picture";
import { useRoom } from "./dressing";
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
 * opens the rail at that piece. Slid to the right it is packed; slid to the
 * left it goes one step back, out of the bag or off her. Place it with
 * `className` and tell it how high it may be with `--room`: with many pieces
 * on, the tiles draw together.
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

  const slides = (id: string): { right?: TileSlide; left?: TileSlide } =>
    room.packed.includes(id)
      ? {
          left: {
            label: "Take out",
            icon: Undo2,
            onSlide: () => room.pack([id], false),
          },
        }
      : {
          right: {
            label: "Pack",
            icon: Luggage,
            tone: "done",
            onSlide: () => room.pack([id], true),
          },
          left: {
            label: "Take off",
            icon: Hanger,
            onSlide: () => room.swap([id], null),
          },
        };

  return (
    <section
      aria-label="What she wears"
      className={cn(styles.tiles, className)}
      style={{ "--count": pieces.length + 1 } as CSSProperties}
    >
      <PieceTile
        on={on}
        name={`Hair: ${hair}`}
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
        return (
          <SlideTile key={piece.id} {...slides(piece.id)}>
            <span data-tile={piece.id} className="block">
              <PieceTile
                on={on}
                name={piece.name}
                packed={room.packed.includes(piece.id)}
                chosen={piece.id === room.chosen?.id}
                onClick={() => room.pick(piece.id)}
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
          </SlideTile>
        );
      })}
    </section>
  );
}
