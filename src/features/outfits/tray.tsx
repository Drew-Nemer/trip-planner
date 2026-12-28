"use client";

import { ArrowLeftRight, Pencil, X } from "lucide-react";
import type { ReactNode } from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { Sheet } from "@/components/sheet";
import { TileHook } from "@/components/tile-hook";
import { type Changes, lookWith } from "./croquis/details";
import { PieceEditor, type Restyled } from "./croquis/piece-editor";
import { LookPicture } from "./croquis/piece-picture";
import { SLOT_VALUES, type Slot } from "./garments";

/** A piece as the tray shows it, with the part of the body it belongs to. */
export type TrayPiece = {
  id: string;
  name: string;
  slot: Slot;
  look?: Changes | null;
};

/** One piece on its hanger: the hook, its picture and its name. */
export function RackTile({
  piece,
  on,
  children,
}: {
  piece: TrayPiece;
  /** Whether it is on the figure, or the one being looked at. */
  on: boolean;
  /** What sits in the picture's corner. */
  children?: ReactNode;
}) {
  const Icon = iconFor(piece.name, SLOT_ICONS[piece.slot]);
  const look = lookWith(piece.name, piece.slot, piece.look);
  return (
    <>
      <TileHook />
      <span
        className={`tile mx-auto grid place-items-center ${on ? "tile-on" : ""}`}
      >
        {look ? (
          <LookPicture look={look} size={54} />
        ) : (
          <Icon
            className={`size-[26px] ${on ? "text-foreground" : "text-muted-foreground"}`}
            aria-hidden
          />
        )}
        {children}
      </span>
      <span
        className={`as-typed mt-1 line-clamp-2 text-[11px] leading-[13px] font-semibold text-balance ${on ? "" : "text-muted-foreground"}`}
      >
        {piece.name}
      </span>
    </>
  );
}

/** A worn piece's name above the tray. Tapping it opens the Change sheet. */
export function WornName({
  piece,
  onRestyle,
}: {
  piece: TrayPiece;
  onRestyle: (restyled: Restyled) => void;
}) {
  const name = (
    <span className="line-clamp-2 min-w-0 font-display text-[17px] leading-tight">
      {piece.name}
    </span>
  );
  if (!lookWith(piece.name, piece.slot)) {
    return <span className="flex min-h-11 items-center">{name}</span>;
  }
  return (
    <Sheet
      title={piece.name}
      triggerLabel={`Change how ${piece.name} looks`}
      triggerClassName="press inline-flex min-h-11 min-w-0 cursor-pointer items-center gap-2 text-left"
      trigger={
        <>
          {name}
          <span className="tag">
            <Pencil className="size-3" aria-hidden /> Change
          </span>
        </>
      }
    >
      <PieceEditor
        name={piece.name}
        slot={piece.slot}
        changes={piece.look}
        onChange={onRestyle}
      />
    </Sheet>
  );
}

/**
 * Only what is on the figure, from every part at once. Tapping a piece picks
 * it, to change or swap; the cross takes it off.
 */
export function WearingRack({
  pieces,
  picked,
  onPick,
  onTakeOff,
}: {
  pieces: TrayPiece[];
  /** The id of the piece being looked at. */
  picked?: string;
  onPick: (piece: TrayPiece) => void;
  onTakeOff: (piece: TrayPiece) => void;
}) {
  return SLOT_VALUES.flatMap((slot) =>
    pieces.filter((piece) => piece.slot === slot),
  ).map((piece) => (
    <li key={piece.id} className="relative w-[76px] shrink-0">
      <button
        type="button"
        aria-label={piece.name}
        aria-pressed={piece.id === picked}
        className="press block w-full cursor-pointer text-center"
        onClick={() => onPick(piece)}
      >
        <RackTile piece={piece} on={piece.id === picked} />
      </button>
      <button
        type="button"
        aria-label={`Take off ${piece.name}`}
        className="press absolute top-1.5 -right-1 grid size-9 cursor-pointer place-items-center"
        onClick={() => onTakeOff(piece)}
      >
        <OffMark />
      </button>
    </li>
  ));
}

/** The small cross that says a tap takes the piece off. */
export function OffMark({ className = "" }: { className?: string }) {
  return (
    <span
      className={`grid size-[18px] place-items-center bg-foreground text-background ${className}`}
    >
      <X className="size-3 stroke-[3]" aria-hidden />
    </span>
  );
}

/** Opens the closet at a worn piece's part, to put something else there. */
export function SwapTag({
  piece,
  onSwap,
}: {
  piece: TrayPiece;
  onSwap: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={`Swap ${piece.name} for something else`}
      className="press inline-flex min-h-11 min-w-9 shrink-0 cursor-pointer items-center justify-center"
      onClick={onSwap}
    >
      <span className="tag">
        <ArrowLeftRight className="size-3.5 sm:size-3" aria-hidden />
        <span className="hidden sm:inline">Swap</span>
      </span>
    </button>
  );
}
