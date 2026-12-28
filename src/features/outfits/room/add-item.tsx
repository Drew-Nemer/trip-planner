"use client";

import { useRef } from "react";
import { QuickAdd } from "@/components/quick-add";
import { AddButton } from "@/features/navigation/add-button";
import { lookWith, summaryOf } from "../croquis/details";
import { LookPicture } from "../croquis/piece-picture";
import { GARMENT_SUGGESTIONS, SLOTS, slotTyped } from "../garments";
import { useRoom } from "./dressing";

/** "+ Item" in the strip: type a piece and it is drawn, packed for and on. */
export function AddItem() {
  const { addTyped, slot, locked } = useRoom();
  const panel = useRef<HTMLDivElement>(null);
  if (locked) return null;
  return (
    <AddButton adds="Item" title="Add an item">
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
            // Out of the way, so she can be seen wearing it.
            panel.current?.closest("dialog")?.close();
          }}
          label="Add an item"
          placeholder="Black turtleneck"
          suggestions={GARMENT_SUGGESTIONS}
          preview={(typed) => {
            const goes = slotTyped(typed, slot);
            const look = lookWith(typed, goes);
            return (
              look && (
                <p className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
                  <LookPicture look={look} size={64} />
                  <span>
                    {summaryOf(look)}
                    <span className="block">
                      Goes with {SLOTS[goes].toLowerCase()}
                    </span>
                  </span>
                </p>
              )
            );
          }}
        />
        <p className="mt-3 text-sm text-muted-foreground">
          It goes straight on her and onto the packing list.
        </p>
      </div>
    </AddButton>
  );
}
