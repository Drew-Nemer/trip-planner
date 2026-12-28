"use client";

import { useEffect } from "react";
import { DragPiece, useCarried, useDropTarget } from "@/components/kit/motion";
import type { Look } from "./croquis/croquis";
import { FigureDefs, Piece } from "./croquis/croquis-figure";
import { lookWith } from "./croquis/details";
import { drawPiece, pieceBox } from "./croquis/piece";
import type { Slot } from "./garments";
import type { WornPiece } from "./outfit-figure";

/** The kind a piece has while it is worn, so it can only come off. */
export const wornKind = (id: string) => `worn:${id}`;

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
  onOpen,
}: {
  pieces: WornPiece[];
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
                onOpen={() => onOpen(piece)}
              />
            )
          );
        })}
    </div>
  );
}

function Handle({
  piece,
  look,
  onOpen,
}: {
  piece: WornPiece;
  look: Look;
  onOpen: () => void;
}) {
  const { left, top, width, height, viewBox } = pieceBox(look);
  const id = `lift-${piece.id}`;
  const { shapes } = drawPiece(look);
  return (
    <div
      data-worn={piece.id}
      className="pointer-events-auto absolute"
      style={{
        left: `${(left / 240) * 100}%`,
        top: `${(top / 560) * 100}%`,
        width: `${(width / 240) * 100}%`,
        height: `${(height / 560) * 100}%`,
      }}
    >
      <DragPiece
        id={piece.id}
        type={wornKind(piece.id)}
        axis="none"
        tabIndex={-1}
        // Seen only in the hand: on the figure the sketch already shows it.
        className="size-full after:hidden! [&[data-axis]>*]:opacity-0"
        onActivate={onOpen}
      >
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
      </DragPiece>
    </div>
  );
}

/** Where a worn piece is on the screen, before it comes off. */
export const spotOf = (pieceId: string) =>
  document.querySelector(`[data-worn="${pieceId}"]`)?.getBoundingClientRect();

type Spot = { left: number; top: number; width: number; height: number };

/**
 * Sends a garment's picture from where it was to its hanger in the tray, so
 * it is clear where it went. When its part of the closet is not open there is
 * no hanger, and it goes to that part's button instead. Purely for show: a
 * copy flies and is removed. Call it before the piece comes off.
 */
export function flyToHanger(pieceId: string, part: Slot, from: Spot) {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const worn = document
    .querySelector(`[data-worn="${pieceId}"] svg`)
    ?.cloneNode(true);
  // The tray may be turning to this piece's part; wait for its hanger.
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      const hung = document.querySelector(
        `[data-hanger="${pieceId}"] .tile svg, [data-hanger="${pieceId}"][data-garment] svg`,
      );
      const home =
        hung ??
        document.getElementById(`part-${part}`) ??
        document.querySelector("[data-closet]");
      const row = home
        ?.closest("ul, [role=tablist], [role=radiogroup], [data-closet]")
        ?.getBoundingClientRect();
      const copy = (hung?.cloneNode(true) ?? worn) as SVGSVGElement | undefined;
      if (!home || !row || !copy) return;
      const at = home.getBoundingClientRect();
      const height = hung ? at.height : 24;
      const width = hung ? at.width : (24 * from.width) / from.height;
      const left = at.left + (at.width - width) / 2;
      const top = at.top + (at.height - height) / 2;
      // Scrolled out of sight: head for the edge it is behind.
      const x = Math.min(
        Math.max(left, row.left - width / 2),
        row.right - width / 2,
      );
      Object.assign(copy.style, {
        position: "fixed",
        left: `${x}px`,
        top: `${top}px`,
        width: `${width}px`,
        height: `${height}px`,
        zIndex: "55",
        pointerEvents: "none",
      });
      document.body.append(copy);
      const dx = from.left + from.width / 2 - (x + width / 2);
      const dy = from.top + from.height / 2 - (top + height / 2);
      const big = from.height / height;
      const flight = copy.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${big})` },
          {
            transform: `translate(${dx * 0.3}px, ${dy * 0.35 - 20}px) scale(${1 + (big - 1) * 0.35}) rotate(-6deg)`,
            opacity: 1,
            offset: 0.7,
          },
          { transform: "none", opacity: hung && x === left ? 1 : 0 },
        ],
        { duration: 420, easing: "cubic-bezier(0.3, 0.6, 0.2, 1)" },
      );
      flight.onfinish = () => copy.remove();
      flight.oncancel = () => copy.remove();
    }),
  );
}
