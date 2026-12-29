"use client";

import { useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { putBackPetThing, removePetThing } from "./actions";
import type { PetThing } from "./care";

/** Takes a thing off a pet's list at once, with Undo for a slip. */
export function RemoveThing({
  spaceKey,
  thing,
}: {
  spaceKey: string;
  thing: PetThing;
}) {
  const [pending, startTransition] = useTransition();
  const remove = () =>
    startTransition(async () => {
      await saved(async () => {
        const removed = await removePetThing(spaceKey, thing.id);
        if (!removed) return;
        toast(`${thing.name} is off the list`, {
          action: {
            label: "Undo",
            onClick: () => saved(() => putBackPetThing(spaceKey, removed)),
          },
        });
      });
    });
  return (
    <button
      type="button"
      className="btn btn-danger"
      disabled={pending}
      onClick={remove}
    >
      Remove
    </button>
  );
}
