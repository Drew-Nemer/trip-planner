"use client";

import { Check } from "lucide-react";
import { AddAnything } from "@/features/add-plan/add-anything";
import { PlusButton } from "@/features/navigation/add-button";
import { usePacking } from "../selection";
import { useAdding } from "./adding";
import { bagInView } from "./state";
import { useBegun } from "./use-begun";
import { useRoom } from "./view-state";

/**
 * The plus at the end of the strip. Before the trip it opens the panel that is
 * behind every plus, over the bag that is open. Once the trip has begun it
 * opens the line under the bag instead, because a thing may have been got
 * there. While that line is open it is a check mark, for when that is done.
 */
export function AddItem({ starts }: { starts: string }) {
  const { open, start, stop } = useAdding();
  const { bags, leg } = usePacking();
  const { state } = useRoom();
  const begun = useBegun(starts);
  const into = bagInView(state);
  const bag = bags.find(({ id }) => id === into);
  const isPerson = state.who !== "all" && state.who !== "shared";
  if (!open && !begun && leg === "out") {
    return (
      <AddAnything
        page="packing"
        who={bag?.person_id ?? (isPerson ? state.who : undefined)}
        bag={bag?.id}
      />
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
