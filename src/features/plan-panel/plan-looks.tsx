"use client";

import { Check, ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { SLOT_ICONS } from "@/components/icons";
import { saved } from "@/components/save-failed";
import { lookFor } from "@/features/outfits/croquis/croquis";
import { GarmentPicture } from "@/features/outfits/garment-picture/garment-picture";
import { garmentShapeFor } from "@/features/outfits/garment-picture/shapes";
import { GhostFigure } from "@/features/outfits/ghost-figure";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { setPacked } from "@/features/packing/actions";
import backdrop from "@/features/pictures/scenes/look.jpg";
import { figureOf } from "@/features/spaces/avatar";
import { routes } from "@/lib/routes";
import type { LookPiece, OpenableLook, TripFacts } from "./types";

/**
 * What is worn for a plan: the figure in it, and each piece with whether it
 * is packed. With more than one outfit picked, the arrows go through them.
 */
export function PlanLooks({
  planName,
  looks,
  trip,
  onChoose,
}: {
  planName: string;
  looks: OpenableLook[];
  trip: TripFacts;
  /** Opens the outfits to pick from. */
  onChoose: () => void;
}) {
  const [at, setAt] = useState(0);
  if (looks.length === 0) {
    return (
      <button
        type="button"
        aria-label={`Choose an outfit for ${planName}`}
        className="press flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-input px-4 py-2 text-left text-muted-foreground hover:border-foreground hover:text-foreground"
        onClick={onChoose}
      >
        <GhostFigure className="h-12 shrink-0 opacity-50" />
        <span className="text-sm font-semibold">Choose an outfit</span>
      </button>
    );
  }
  const index = Math.min(at, looks.length - 1);
  const step = (by: number) =>
    setAt((index + by + looks.length) % looks.length);
  const { outfit, pieces } = looks[index];
  const wearer = trip.people.find((person) => person.id === outfit.person_id);
  return (
    <section
      aria-label={`${outfit.name}${wearer ? `, ${wearer.name}` : ""}`}
      className="flex gap-3.5"
    >
      <Link
        href={routes.outfit(trip.spaceKey, trip.tripId, outfit.id)}
        aria-label={`Dress ${outfit.name}`}
        className="press relative flex h-[14.125rem] w-[6.75rem] shrink-0 justify-center overflow-hidden rounded-2xl bg-cover bg-center py-2 min-[390px]:w-[7.75rem]"
        style={{ backgroundImage: `url(${backdrop.src})` }}
      >
        <OutfitFigure
          pieces={pieces}
          label={`${outfit.name} outfit`}
          styling={outfit.styling}
          figure={wearer && figureOf(wearer.avatar)}
        />
      </Link>
      <div className="min-w-0 flex-1">
        <div className="flex min-h-9 items-center justify-between gap-1">
          <h3 className="as-typed min-w-0 font-display text-2xl break-words leading-tight italic">
            {wearer ? `${wearer.name}’s look` : "The look"}
          </h3>
          {looks.length > 1 && (
            <span className="-mr-2 flex shrink-0">
              <Step label="Previous outfit" onClick={() => step(-1)}>
                <ChevronLeft className="size-5" aria-hidden />
              </Step>
              <Step label="Next outfit" onClick={() => step(1)}>
                <ChevronRight className="size-5" aria-hidden />
              </Step>
            </span>
          )}
        </div>
        {/* The outfit's own name, and the way to another one, on one line. */}
        <button
          type="button"
          aria-label={`${outfit.name}. Change the outfit.`}
          className="-my-2 flex min-h-11 w-full cursor-pointer items-center gap-2 text-left text-sm"
          onClick={onChoose}
        >
          <span className="as-typed truncate text-muted-foreground">
            {outfit.name}
          </span>
          <span className="shrink-0 font-semibold underline decoration-line underline-offset-4">
            Change
          </span>
        </button>
        <Pieces key={outfit.id} pieces={pieces} spaceKey={trip.spaceKey} />
      </div>
    </section>
  );
}

function Step({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className="grid h-11 w-9 cursor-pointer place-items-center rounded-full hover:bg-line/50"
      onClick={onClick}
    >
      {children}
    </button>
  );
}

/** Each piece as a tile. Tapping one packs it, and tapping again unpacks it. */
function Pieces({
  pieces,
  spaceKey,
}: {
  pieces: LookPiece[];
  spaceKey: string;
}) {
  const [shown, flip] = useOptimistic(
    pieces,
    (now, changed: { id: string; packed: boolean }) =>
      now.map((piece) =>
        piece.id === changed.id ? { ...piece, packed: changed.packed } : piece,
      ),
  );
  const [, startTransition] = useTransition();
  if (pieces.length === 0) {
    return (
      <p className="mt-2 text-sm text-muted-foreground">
        No pieces yet. Tap the figure to dress it.
      </p>
    );
  }
  const left = shown.filter((piece) => !piece.packed);
  return (
    <>
      <ul className="mt-2.5 flex flex-wrap gap-2.5">
        {shown.map((piece) => (
          <li key={piece.id}>
            <button
              type="button"
              aria-pressed={piece.packed}
              aria-label={`${piece.name}, ${piece.packed ? "packed" : "still to pack"}`}
              title={piece.name}
              className={`press relative grid size-[3.375rem] cursor-pointer place-items-center rounded-[16px] bg-white shadow-[0_6px_14px_-8px_rgb(34_58_74/0.6)] ${
                piece.packed
                  ? "ring-1 ring-line"
                  : "ring-[2.5px] ring-destructive"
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
              {piece.packed && (
                <span className="absolute -top-1.5 -right-1.5 grid size-[1.125rem] place-items-center rounded-full bg-success text-white ring-2 ring-white">
                  <Check className="size-3" strokeWidth={3.5} aria-hidden />
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      <p
        aria-live="polite"
        className={`as-typed mt-2.5 text-sm leading-snug font-bold ${left.length ? "text-destructive" : "text-success"}`}
      >
        {left.length === 0
          ? "All packed"
          : left.length <= 2
            ? `${left.map((piece) => piece.name).join(" and ")} to pack`
            : `${left.length} to pack`}
      </p>
    </>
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
      size={40}
      color={look?.colorKnown ? look.color : undefined}
    />
  );
}
