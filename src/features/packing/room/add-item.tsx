"use client";

import { Check } from "lucide-react";
import { AddAnything } from "@/features/add-plan/add-anything";
import { PlusButton } from "@/features/navigation/add-button";
import { usePacking } from "../selection";
import { useAdding } from "./adding";
import { useBegun } from "./use-begun";
import { useRoom } from "./view-state";

/**
 * The plus at the end of the strip. It opens the panel every page has, for the
 * bag that is open. Once the trip has begun, things may also have been got
 * there, which that panel does not ask about: then it puts the cursor in the
 * line under the bag. While that line is open, it is a check mark for done.
 */
export function AddItem({
  starts,
  who,
}: {
  /** The trip's first day. */
  starts: string;
  /** Whose things are on screen, if it is one person's. */
  who?: string;
}) {
  const { leg } = usePacking();
  const { state } = useRoom();
  const { open, start, stop } = useAdding();
  const begun = useBegun(starts);
  if (!open && leg === "out" && !begun) {
    return (
      <AddAnything page="packing" who={who} bag={state.bag ?? undefined} />
    );
  }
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
