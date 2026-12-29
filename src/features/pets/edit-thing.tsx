"use client";

import { Pencil } from "lucide-react";
import { useState, useTransition } from "react";
import { useKept } from "@/components/kit/panel-words";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { FIELD_BOX, SavedField } from "@/components/saved-field";
import { cn } from "@/lib/utils";
import {
  putBackPetThing,
  type RemovedPetThing,
  removePetThing,
  renamePetThing,
} from "./actions";
import type { PetThing } from "./care";

/** The pencil on a thing: type over it, or take it off the pet's list. */
export function EditThing({
  thing,
  petName,
  spaceKey,
}: {
  thing: PetThing;
  petName: string;
  spaceKey: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const [isRemoving, startTransition] = useTransition();
  const typed = useKept(isOpen);

  const remove = () =>
    startTransition(async () => {
      let removed: RemovedPetThing | null = null;
      const isDone = await saved(async () => {
        removed = await removePetThing(spaceKey, thing.id);
      });
      if (!isDone) return;
      setOpen(false);
      const whole = removed as RemovedPetThing | null;
      if (!whole) return;
      toast(`${whole.name} is off the list`, {
        action: {
          label: "Undo",
          onClick: () => saved(() => putBackPetThing(spaceKey, whole)),
        },
      });
    });

  return (
    <>
      <button
        type="button"
        aria-label={`Edit ${thing.name}`}
        className="press -mr-2.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground hover:bg-accent"
        onClick={() => setOpen(true)}
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <SmallPanel
        label={`Change ${thing.name}`}
        title={
          <h2 className={cn(PANEL_TITLE, "as-typed")}>{petName}’s list</h2>
        }
        fact={
          <p className="text-[15px] leading-5 font-semibold text-muted-foreground">
            Kept for every trip
          </p>
        }
        isOpen={isOpen}
        mayClose={typed.keep}
        onClose={() => setOpen(false)}
      >
        <SavedField
          label="What"
          value={thing.name}
          placeholder={thing.name}
          max={120}
          oneLine
          isOnly
          startsTyping
          kept={typed}
          className={cn(FIELD_BOX, "mt-3")}
          onSave={async (name) =>
            // Nothing typed leaves it as it was: taking it off is a button.
            !name.trim() ||
            saved(() => renamePetThing(spaceKey, thing.id, name))
          }
        />
        <button
          type="button"
          className="btn btn-danger mt-3"
          disabled={isRemoving}
          onClick={remove}
        >
          Remove
        </button>
      </SmallPanel>
    </>
  );
}
