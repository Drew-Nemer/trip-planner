"use client";

import { Plus } from "lucide-react";
import { useRef } from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { PieceTile } from "@/components/kit/day";
import { QuickAdd } from "@/components/quick-add";
import { AddAnything } from "@/features/add-plan/add-anything";
import { useStartAdding } from "@/features/add-plan/adding";
import { AddsRow } from "@/features/add-plan/adds-row";
import { AddButton } from "@/features/navigation/add-button";
import { lastThing } from "@/features/packing/last-thing";
import { PiecePicture } from "../croquis/piece-picture";
import { finds } from "../find";
import { guessGarments, type Slot, slotFor } from "../garments";
import { useRoom } from "./dressing";
import { FIRST, shortNames } from "./names";
import { TypedPieces } from "./typed-pieces";

const ID = "add-item";

/** Opens the panel from somewhere else, such as the closet's menu. */
export const openAddItem = () => document.getElementById(ID)?.click();

/**
 * Where a part of the closet has nothing in it yet: "Add a top" opens the
 * same panel as the plus, for that part.
 */
export function AddFirst({ slot }: { slot: Slot }) {
  const { open, on } = useRoom();
  // A dress is a start as good as a top, and nothing is on her yet.
  const add =
    slot === "top" && on.length === 0
      ? "Add a top or a dress"
      : FIRST[slot].add;
  return (
    <button
      type="button"
      className="btn bg-white/90"
      onClick={() => {
        open(slot);
        openAddItem();
      }}
    >
      <Plus className="size-5" aria-hidden /> {add}
    </button>
  );
}

/**
 * The plus in the strip: type a piece and it is drawn, packed for and on.
 * What she types also finds what is in her closet already. What every other
 * plus adds is under it.
 */
export function AddItem() {
  const { addTyped, locked, slot } = useRoom();
  const startAdding = useStartAdding();
  const panel = useRef<HTMLDivElement>(null);
  // A locked look takes no pieces, so it adds what any page can.
  if (locked) return <AddAnything page="outfits" />;
  // Out of the way, so she can be seen wearing it.
  const close = () => panel.current?.closest("dialog")?.close();
  return (
    <AddButton id={ID} title="Add an item" staysOnKeys>
      <div
        ref={(element) => {
          panel.current = element;
          // The panel opens with the cursor in the box.
          element?.querySelector("input")?.setAttribute("autofocus", "");
        }}
      >
        <QuickAdd
          onAdd={async (typed) => {
            // The box holds back what changes before this until it is saved.
            await null;
            const saving = addTyped(typed);
            close();
            await saving;
          }}
          label="Add an item, or find one in the closet"
          placeholder={FIRST[slot].like}
          suggest={guessGarments}
          last={lastThing}
          empty={<InCloset onPick={close} />}
          preview={(typed, line) => (
            <>
              <TypedPieces typed={line} />
              <InCloset typed={typed} onPick={close} />
            </>
          )}
        />
        <div className="mt-4">
          <AddsRow
            legend="Or add something else"
            onPick={(adds) => {
              close();
              startAdding({ adds });
            }}
          />
        </div>
      </div>
    </AddButton>
  );
}

/** What she has that fits the words typed so far; a tap puts it on. */
function InCloset({
  typed = "",
  onPick,
}: {
  typed?: string;
  onPick: () => void;
}) {
  const { closet, on, start } = useRoom();
  const found = closet
    .filter((piece) => !on.includes(piece.id))
    .map((piece) => ({ ...piece, slot: slotFor(piece) }))
    .filter((piece) => finds(piece, typed));
  if (found.length === 0) return null;
  const names = shortNames(found);
  return (
    <section aria-label="In the closet" className="mt-4">
      <h3 className="text-sm font-bold">In the closet</h3>
      <ul className="-mx-1 mt-2 grid max-h-[46dvh] grid-cols-[repeat(auto-fill,minmax(74px,1fr))] gap-x-1 gap-y-3 overflow-y-auto px-1 py-1">
        {found.map((piece) => {
          const Icon = iconFor(piece.name, SLOT_ICONS[piece.slot]);
          return (
            <li key={piece.id}>
              <button
                type="button"
                title={piece.name}
                aria-label={`Put on ${piece.name}`}
                className="press grid w-full cursor-pointer justify-items-center gap-1"
                onClick={() => {
                  start(piece);
                  onPick();
                }}
              >
                <PieceTile name={piece.name}>
                  <PiecePicture
                    name={piece.name}
                    slot={piece.slot}
                    changes={piece.look}
                    size={46}
                    fallback={<Icon className="size-6" />}
                  />
                </PieceTile>
                <span className="w-full truncate text-center text-xs font-semibold">
                  {names.get(piece.id)}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
