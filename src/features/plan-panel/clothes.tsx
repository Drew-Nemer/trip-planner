"use client";

import Link from "next/link";
import { useOptimistic, useTransition } from "react";
import { SLOT_ICONS } from "@/components/icons";
import { saved } from "@/components/save-failed";
import { lookFor } from "@/features/outfits/croquis/croquis";
import { GarmentPicture } from "@/features/outfits/garment-picture/garment-picture";
import { garmentShapeFor } from "@/features/outfits/garment-picture/shapes";
import { setPacked } from "@/features/packing/actions";
import type { LookPiece } from "./types";

/** One row holds this many and stays easy to hit. */
const MOST = 6;

/**
 * What is worn, as small pictures. A piece that is packed is simply there;
 * one that is not has a red edge and says so. A tap packs it, and another tap
 * takes it out again.
 */
export function Clothes({
  pieces,
  spaceKey,
  look,
}: {
  pieces: LookPiece[];
  spaceKey: string;
  /** Where the whole look is, when it is more than fits here. */
  look: string;
}) {
  const [shown, flip] = useOptimistic(
    pieces,
    (now, changed: { id: string; packed: boolean }) =>
      now.map((piece) =>
        piece.id === changed.id ? { ...piece, packed: changed.packed } : piece,
      ),
  );
  const [, startTransition] = useTransition();
  if (pieces.length === 0) return null;
  // With more than fits, what is still to pack is what has to be seen. By how
  // it was before the tap, so that nothing jumps away under a finger.
  const missing = new Set(
    pieces.filter((piece) => !piece.packed).map((piece) => piece.id),
  );
  const fits = shown.length <= MOST;
  const row = fits
    ? shown
    : [...shown]
        .sort((a, b) => Number(missing.has(b.id)) - Number(missing.has(a.id)))
        .slice(0, MOST - 1);
  const more = shown.length - row.length;
  const labelled = row.some((piece) => !piece.packed);
  return (
    <ul
      aria-label="What to wear"
      className={`mt-4 grid grid-cols-6 gap-[9px] ${labelled ? "mb-3" : ""}`}
    >
      {row.map((piece) => (
        <li key={piece.id} className="relative">
          <button
            type="button"
            aria-pressed={piece.packed}
            aria-label={`${piece.name}, ${piece.packed ? "packed" : "to pack"}`}
            title={piece.name}
            className={`press grid h-14 w-full cursor-pointer place-items-center rounded-[15px] bg-white ${
              piece.packed
                ? "ring-1 ring-[#111114]/10"
                : "ring-[2.5px] ring-[#c22e18]"
            }`}
            onClick={() =>
              startTransition(async () => {
                const packed = !piece.packed;
                flip({ id: piece.id, packed });
                await saved(() => setPacked(spaceKey, piece.id, packed));
              })
            }
          >
            <PiecePicture piece={piece} />
          </button>
          {!piece.packed && (
            <span
              aria-hidden
              className="pointer-events-none absolute -bottom-[11px] left-1/2 h-5 -translate-x-1/2 rounded-[7px] bg-[#c22e18] px-[7px] text-[11.5px] leading-5 font-extrabold whitespace-nowrap text-white"
            >
              To pack
            </span>
          )}
        </li>
      ))}
      {more > 0 && (
        <li>
          {/* In place of the opened plan, so that Back lands on the page. */}
          <Link
            href={look}
            replace
            aria-label={`${more} more pieces`}
            className="press grid h-14 w-full place-items-center rounded-[15px] bg-[#302c7c]/8 text-[15px] font-extrabold text-[#302c7c]"
          >
            +{more}
          </Link>
        </li>
      )}
    </ul>
  );
}

/** The piece drawn flat in its own colour, or its kind's icon. */
function PiecePicture({ piece }: { piece: LookPiece }) {
  const shape = garmentShapeFor(piece.name);
  if (!shape) {
    const Icon = SLOT_ICONS[piece.slot];
    return <Icon className="size-7" strokeWidth={1.6} aria-hidden />;
  }
  const look = lookFor(piece.name, piece.slot);
  return (
    <GarmentPicture
      shape={shape}
      size={42}
      color={look?.colorKnown ? look.color : undefined}
    />
  );
}
