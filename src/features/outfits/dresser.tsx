"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useOptimistic, useState, useTransition } from "react";
import { QuickAdd } from "@/components/quick-add";
import { saved } from "@/components/save-failed";
import type { Figure } from "@/features/spaces/avatar";
import type { PackingItem } from "@/lib/database.types";
import { FigureZones } from "./figure-zones";
import {
  GARMENT_SUGGESTIONS,
  SLOT_VALUES,
  SLOTS,
  type Slot,
  slotByName,
  slotFor,
} from "./garments";
import { OutfitFigure } from "./outfit-figure";
import { flip, slotAt, type Zone } from "./rack";

/**
 * Dressing an outfit: the look stays in view on top while the wearer's
 * things are browsed underneath, one part of the body at a time. Tapping a
 * piece puts it on, tapping again takes it off. Swiping across the figure, or
 * the arrows under it, flips through the pieces for that part like a rack.
 */
export function Dresser({
  closet,
  worn,
  name,
  styling,
  figure,
  onWear,
  onSwap,
  onAdd,
}: {
  /** The outfit's name and styling note, for the sketch. */
  name: string;
  styling: string | null;
  /** What the wearer looks like. */
  figure?: Figure;
  /** Everything the wearer is packing, plus what is shared. */
  closet: PackingItem[];
  /** The ids of the pieces in this outfit. */
  worn: string[];
  onWear: (packingItemId: string, worn: boolean) => Promise<unknown>;
  /** One flip of the rack: these come off and that one goes on, together. */
  onSwap: (off: string[], on: string | null) => Promise<unknown>;
  /** Adds typed pieces; the slot is where they were typed. */
  onAdd: (text: string, typedUnder: Slot) => Promise<unknown>;
}) {
  const [on, change] = useOptimistic(
    worn,
    (current, { off, on }: { off: string[]; on: string[] }) => [
      ...current.filter((id) => !off.includes(id)),
      ...on.filter((id) => !current.includes(id)),
    ],
  );
  const [, startTransition] = useTransition();

  const bySlot = Map.groupBy(closet, slotFor);
  const [slot, setSlot] = useState<Slot>(
    () =>
      (["top", "dress"] as const).find((value) => bySlot.has(value)) ??
      SLOT_VALUES.find((value) => bySlot.has(value)) ??
      "top",
  );
  const pieces = bySlot.get(slot) ?? [];
  const wearing = closet
    .filter((piece) => on.includes(piece.id))
    .map((piece) => ({ id: piece.id, name: piece.name, slot: slotFor(piece) }));
  const label = SLOTS[slot].toLowerCase();
  const [coatOff, setCoatOff] = useState(false);
  const hasLayer = wearing.some((piece) => piece.slot === "layer");

  const open = (next: Slot) => {
    setSlot(next);
    // The coat has to be on to see it change.
    if (next === "layer") setCoatOff(false);
    document
      .getElementById(`part-${next}`)
      ?.scrollIntoView({ inline: "center", block: "nearest" });
  };

  /** Flips the rack for one part of the outfit, one piece along. */
  const flipRack = (part: Slot, step: 1 | -1) => {
    open(part);
    const swap = flip(bySlot.get(part) ?? [], on, step);
    if (!swap.off && !swap.on) return;
    const off = swap.off ? [swap.off.id] : [];
    startTransition(async () => {
      change({ off, on: swap.on ? [swap.on.id] : [] });
      await saved(() => onSwap(off, swap.on?.id ?? null));
    });
  };

  /** Which part a touch on the figure means; a coat that is off is skipped. */
  const partAt = (zone: Zone, gesture: "tap" | "swipe") =>
    slotAt(
      zone,
      slot,
      new Set(
        wearing
          .map((piece) => piece.slot)
          .filter((worn) => !(coatOff && worn === "layer")),
      ),
      new Set(bySlot.keys()),
      gesture,
    );

  const onNow = pieces.findLast((piece) => on.includes(piece.id));

  return (
    <>
      <div className="sticky top-0 z-10 -mx-5 flex h-[45dvh] min-h-64 stage glass-strong border-b border-line px-5 py-3">
        <OutfitFigure
          pieces={wearing}
          label={`${name} outfit`}
          styling={styling}
          figure={figure}
          withoutLayers={coatOff}
          overlay={
            <FigureZones
              onTap={(zone) => open(partAt(zone, "tap"))}
              onSwipe={(zone, step) => flipRack(partAt(zone, "swipe"), step)}
            />
          }
        />
        {hasLayer && (
          <button
            type="button"
            className="chip absolute top-3 right-5 cursor-pointer"
            onClick={() => setCoatOff(!coatOff)}
          >
            {coatOff ? "Put coat on" : "Take coat off"}
          </button>
        )}
      </div>

      <div
        role="tablist"
        aria-label="Part of the outfit"
        className="relative -mx-5 flex gap-1.5 overflow-x-auto px-5 py-3"
      >
        {SLOT_VALUES.map((value) => {
          const count = wearing.filter((piece) => piece.slot === value).length;
          return (
            <button
              key={value}
              type="button"
              role="tab"
              id={`part-${value}`}
              aria-selected={value === slot}
              className={`chip shrink-0 cursor-pointer ${
                value === slot ? "chip-on" : "hover:border-pine/40"
              }`}
              onClick={() => setSlot(value)}
            >
              {SLOTS[value]}
              {count > 0 && (
                <span className="text-xs opacity-80">
                  <span className="sr-only">, </span>
                  {count}
                  <span className="sr-only"> on</span>
                </span>
              )}
            </button>
          );
        })}
      </div>

      {pieces.length > 0 && (
        <div className="mb-3 flex items-center gap-1">
          <button
            type="button"
            aria-label={`Previous ${label}`}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-accent"
            onClick={() => flipRack(slot, -1)}
          >
            <ChevronLeft className="size-5" aria-hidden />
          </button>
          <p aria-live="polite" className="min-w-0 flex-1 text-center">
            <span className="block truncate font-display leading-tight">
              {onNow ? onNow.name : `No ${label} on`}
            </span>
            <span className="block text-xs text-muted-foreground">
              {onNow
                ? `${pieces.indexOf(onNow) + 1} of ${pieces.length}`
                : `${pieces.length} to flip through`}
            </span>
          </p>
          <button
            type="button"
            aria-label={`Next ${label}`}
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-accent"
            onClick={() => flipRack(slot, 1)}
          >
            <ChevronRight className="size-5" aria-hidden />
          </button>
        </div>
      )}

      {pieces.length === 0 ? (
        <p className="py-4 text-sm text-muted-foreground">
          Nothing under {label} yet. Type it below and it goes straight on.
        </p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {pieces.map((piece) => {
            const isOn = on.includes(piece.id);
            return (
              <li key={piece.id}>
                <button
                  type="button"
                  aria-pressed={isOn}
                  className={`relative flex h-24 w-full cursor-pointer flex-col justify-end rounded-2xl border bg-card p-2.5 text-left transition-shadow ${
                    isOn
                      ? "border-ink shadow-[inset_0_0_0_1.5px_var(--color-ink)]"
                      : "border-line hover:border-pine/40"
                  }`}
                  onClick={() =>
                    startTransition(async () => {
                      change(
                        isOn
                          ? { off: [piece.id], on: [] }
                          : { off: [], on: [piece.id] },
                      );
                      await saved(() => onWear(piece.id, !isOn));
                    })
                  }
                >
                  <span
                    role="img"
                    aria-label={piece.packed ? "Packed" : "Not packed yet"}
                    className={`absolute top-2.5 right-2.5 size-2 rounded-full ${
                      piece.packed
                        ? "bg-pine"
                        : "border border-muted-foreground/60"
                    }`}
                  />
                  <span className="line-clamp-2 text-sm leading-tight font-medium">
                    {piece.name}
                  </span>
                  {piece.size && (
                    <span className="mt-0.5 text-xs text-muted-foreground">
                      Size {piece.size}
                    </span>
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      )}

      <div className="mt-3">
        <QuickAdd
          onAdd={(text) => onAdd(text, slot)}
          label={`Add to ${label}`}
          placeholder={`Add to ${label}…`}
          suggestions={GARMENT_SUGGESTIONS.filter(
            (name) => slotByName(name) === slot,
          )}
        />
      </div>
    </>
  );
}
