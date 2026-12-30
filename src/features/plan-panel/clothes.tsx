"use client";

import Link from "next/link";
import { useRef } from "react";
import { SLOT_ICONS } from "@/components/icons";
import { withTicks } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import { lookFor } from "@/features/outfits/croquis/croquis";
import { GarmentPicture } from "@/features/outfits/garment-picture/garment-picture";
import { garmentShapeFor } from "@/features/outfits/garment-picture/shapes";
import type { BagOnTrip } from "@/features/packing/bags";
import { leavePlan } from "./come-back";
import type { LookPiece } from "./types";

type TakeOut = (() => Promise<unknown>) | null;

/** One row holds this many and stays easy to hit. */
const MOST = 6;

/**
 * What is worn, as small pictures. A piece that is packed is simply there. One
 * that is not has a dashed edge, and shortly before leaving a red one that
 * says so. A tap packs it, in its bag if that is clear, and another tap takes
 * it out again.
 */
export function Clothes({
  pieces,
  bags,
  spaceKey,
  tripId,
  planId,
  isUrgent,
  look,
}: {
  pieces: LookPiece[];
  bags: BagOnTrip[];
  spaceKey: string;
  tripId: string;
  /** The plan it is worn for, which Back from the whole look opens again. */
  planId: string;
  /** They leave soon, so what is not packed is in red. */
  isUrgent: boolean;
  /** Where the whole look is, when it is more than fits here. */
  look: string;
}) {
  const { ticks, tick } = useTicks(spaceKey);
  /** What takes a thing out of the bag that a tap here put it in, by its id. */
  const putIn = useRef(new Map<string, Promise<TakeOut>>());
  const shown = withTicks(pieces, ticks, "out");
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
  const pack = ({ id, packed, loose: item }: LookPiece) => {
    tick([id], !packed);
    const before = putIn.current.get(id);
    putIn.current.delete(id);
    if (packed) {
      void before?.then((takeOut) => takeOut?.());
    } else if (item) {
      putIn.current.set(
        id,
        import("@/features/packing/into-sure-bag").then(
          ({ intoSureBag }) => intoSureBag(spaceKey, tripId, { item, bags }),
          () => null,
        ),
      );
    }
  };
  const labelled = isUrgent && row.some((piece) => !piece.packed);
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
                : isUrgent
                  ? "ring-[2.5px] ring-[#c22e18]"
                  : "border-[1.5px] border-dashed border-[#302c7c]/50"
            }`}
            onClick={() => pack(piece)}
          >
            <PiecePicture piece={piece} />
          </button>
          {isUrgent && !piece.packed && (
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
            onNavigate={() => leavePlan(planId)}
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
