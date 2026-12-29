"use client";

import { Check } from "lucide-react";
import { PlusButton } from "@/features/navigation/add-button";
import { useAdding } from "./adding";

/**
 * The plus at the end of the strip. It puts the cursor in the line for typing,
 * under the bag that is open, and turns into a check mark for when that is
 * done. Other pages open a panel instead, which would cover the bag here.
 */
export function AddItem() {
  const { open, start, stop } = useAdding();
  return (
    <span data-tour="packing-add" className="inline-flex">
      {open ? (
        <button
          type="button"
          aria-label="Done adding"
          title="Done adding"
          className="strip-tool strip-add w-11 justify-center px-0 lg:px-0"
          onClick={stop}
        >
          <Check className="size-5.5" strokeWidth={2.6} aria-hidden />
        </button>
      ) : (
        <PlusButton label="Add an item" onClick={start} />
      )}
    </span>
  );
}
