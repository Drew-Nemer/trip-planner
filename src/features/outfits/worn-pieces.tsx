"use client";

import { useEffect } from "react";
import {
  DragPiece,
  DropSpot,
  useCarried,
  useDropTarget,
} from "@/components/kit/motion";
import type { Look } from "./croquis/croquis";
import { FigureDefs, onBlack, Piece } from "./croquis/croquis-figure";
import { lookWith } from "./croquis/details";
import { drawPicture, drawPiece, pieceBox } from "./croquis/piece";
import type { Slot } from "./garments";
import type { WornPiece } from "./outfit-figure";

/** The kind a piece has while it is worn, so it can only come off. */
export const wornKind = (id: string) => `worn:${id}`;
/** And its small picture beside her, which can go off her or into the bag. */
export const tileKind = (id: string) => `tile:${id}`;
/** What can be let go on the closet, to take it off. */
export const comesOff = (worn: readonly { id: string }[]) =>
  worn.flatMap(({ id }) => [wornKind(id), tileKind(id)]);

// What lies on top of what, so the coat comes off before the top under it.
const OVER: Record<Slot, number> = {
  under: 1,
  bottom: 2,
  top: 3,
  dress: 3,
  shoes: 4,
  layer: 5,
  bag: 6,
  accessory: 7,
  beauty: 7,
  extra: 7,
};

/** What is in the hand: a worn piece, or one from the tray. */
export type InHand = { id: string; worn: boolean; overStage: boolean };

/**
 * Tells the dressing screen what is in the hand, and makes everywhere that is
 * neither the figure nor the tray a place to let a worn piece go: pulled off
 * is off, wherever it lands. Goes last inside the `DragArea`, because the
 * first target under the finger wins.
 */
export function Hand({
  worn,
  onChange,
}: {
  /** The ids of the pieces on the figure. */
  worn: string[];
  onChange: (hand: InHand | null) => void;
}) {
  const { ref } = useDropTarget("away", worn.map(wornKind));
  const carried = useCarried();
  const id = carried?.id;
  const isWorn = Boolean(id && carried?.type === wornKind(id));
  const overStage = carried?.over === "stage";
  useEffect(() => {
    onChange(id ? { id, worn: isWorn, overStage } : null);
  }, [onChange, id, isWorn, overStage]);
  return (
    <div
      ref={ref}
      aria-hidden
      className="pointer-events-none invisible fixed inset-0"
    />
  );
}

/**
 * Lets the garments on the figure be picked up where they are drawn. Laid
 * over the sketch: each piece gets an invisible handle the size of its own
 * drawing, and the drawing itself is what follows the finger.
 *
 * It is the pointer's way only. The round buttons and the tray do the same
 * for a keyboard or a screen reader, so the handles stay out of their way.
 */
export function WornPieces({
  pieces,
  onTug,
  onOpen,
}: {
  pieces: WornPiece[];
  /** The look is locked: pulled at, a piece gives a little and this is called. */
  onTug?: () => void;
  /** A tap on a garment. */
  onOpen: (piece: WornPiece) => void;
}) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      {[...pieces]
        .sort((a, b) => OVER[a.slot] - OVER[b.slot])
        .map((piece) => {
          const look = lookWith(piece.name, piece.slot, piece.look);
          return (
            look && (
              <Handle
                key={piece.id}
                piece={piece}
                look={look}
                onTug={onTug}
                onOpen={() => onOpen(piece)}
              />
            )
          );
        })}
    </div>
  );
}

type Place = { left: number; top: number; width: number; height: number };

/** A box in the figure's own 240 by 560, in percent of the figure. */
const onHer = ({ left, top, width, height }: Place): Place => ({
  left: (left / 240) * 100,
  top: (top / 560) * 100,
  width: (width / 240) * 100,
  height: (height / 560) * 100,
});

function Handle({
  piece,
  look,
  onTug,
  onOpen,
}: {
  piece: WornPiece;
  look: Look;
  onTug?: () => void;
  onOpen: () => void;
}) {
  const box = pieceBox(look);
  const at = onHer(box);
  return (
    <div
      data-worn={piece.id}
      className="pointer-events-auto absolute"
      style={{
        left: `${at.left}%`,
        top: `${at.top}%`,
        width: `${at.width}%`,
        height: `${at.height}%`,
      }}
    >
      <DragPiece
        id={piece.id}
        type={wornKind(piece.id)}
        axis="none"
        hangs
        onTug={onTug}
        tabIndex={-1}
        // Seen only in the hand: on the figure the sketch already shows it.
        className="size-full after:hidden! [&[data-axis]>*]:opacity-0"
        onActivate={onOpen}
      >
        <Worn look={look} viewBox={box.viewBox} id={`lift-${piece.id}`} />
      </DragPiece>
    </div>
  );
}

/** A piece by itself, exactly as the figure wears it. */
function Worn({
  look,
  viewBox,
  id,
}: {
  look: Look;
  viewBox: string;
  id: string;
}) {
  const shapes = onBlack(drawPiece(look).shapes);
  return (
    <svg
      viewBox={viewBox}
      className="block size-full overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <FigureDefs id={id} shapes={shapes} />
      </defs>
      {shapes.map((shape, order) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: the drawing's own order never changes
        <Piece key={order} shape={shape} id={id} />
      ))}
    </svg>
  );
}

/**
 * Lights up the place on her where the piece in the hand belongs, which is
 * also where it lands. Laid over the figure, or over her outline while there
 * is nothing on her yet.
 */
export function PlaceForIt({ closet }: { closet: readonly WornPiece[] }) {
  const carried = useCarried();
  const piece = closet.find((each) => each.id === carried?.id);
  const look =
    piece &&
    // What is on her already has no place to go to.
    carried?.type !== wornKind(piece.id) &&
    carried?.type !== tileKind(piece.id) &&
    lookWith(piece.name, piece.slot, piece.look);
  if (!look) return null;
  // The picture in the hand is usually the drawing she wears, with its own
  // margin round it. Shoes and bags have a picture of their own.
  const { viewBox } = drawPiece(look);
  const [left, top, width, height] = viewBox.split(" ").map(Number);
  const box =
    drawPicture(look).viewBox === viewBox
      ? { left, top, width, height, viewBox }
      : pieceBox(look);
  return (
    <DropSpot at={onHer(box)}>
      <Worn look={look} viewBox={box.viewBox} id={`place-${piece.id}`} />
    </DropSpot>
  );
}
