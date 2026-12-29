"use client";

import { useRef } from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { PieceTile } from "@/components/kit/day";
import { QuickAdd } from "@/components/quick-add";
import { AddAnything } from "@/features/add-plan/add-anything";
import { AddButton } from "@/features/navigation/add-button";
import { lastThing } from "@/features/packing/last-thing";
import { lookWith, summaryOf } from "../croquis/details";
import { LookPicture, PiecePicture } from "../croquis/piece-picture";
import { finds } from "../find";
import { GARMENT_SUGGESTIONS, SLOTS, slotFor, slotTyped } from "../garments";
import { useRoom } from "./dressing";
import { shortNames } from "./names";

const ID = "add-item";

/** Opens the panel from somewhere else, such as the closet's menu. */
export const openAddItem = () => document.getElementById(ID)?.click();

/**
 * The plus in the strip: type a piece and it is drawn, packed for and on.
 * What she types also finds what is in her closet already.
 */
export function AddItem() {
  const { addTyped, slot, locked } = useRoom();
  const panel = useRef<HTMLDivElement>(null);
  // A locked look takes no pieces, so it adds what any page can.
  if (locked) return <AddAnything page="outfits" />;
  // Out of the way, so she can be seen wearing it.
  const close = () => panel.current?.closest("dialog")?.close();
  return (
    <AddButton id={ID} title="Add an item">
      <div
        ref={(element) => {
          panel.current = element;
          // The panel opens with the cursor in the box.
          element?.querySelector("input")?.setAttribute("autofocus", "");
        }}
      >
        <QuickAdd
          onAdd={async (typed) => {
            await addTyped(typed);
            close();
          }}
          label="Add an item, or find one in her closet"
          placeholder="Black turtleneck"
          suggestions={GARMENT_SUGGESTIONS}
          last={lastThing}
          empty={<InCloset onPick={close} />}
          preview={(typed) => {
            const goes = slotTyped(typed, slot);
            const look = lookWith(typed, goes);
            return (
              <>
                {look && (
                  <p className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
                    <LookPicture look={look} size={64} />
                    <span>
                      {summaryOf(look)}
                      <span className="block">
                        Goes with {SLOTS[goes].toLowerCase()}
                      </span>
                    </span>
                  </p>
                )}
                <InCloset typed={typed} onPick={close} />
              </>
            );
          }}
        />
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
    <section aria-label="In her closet" className="mt-4">
      <h3 className="text-sm font-bold">In her closet</h3>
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
