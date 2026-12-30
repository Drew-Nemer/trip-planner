"use client";

import { useTransition } from "react";
import { saved } from "@/components/save-failed";
import type { PetKind } from "@/lib/database.types";
import { makePet } from "./actions";
import { rememberAdded } from "./just-added";
import { PET_KIND_VALUES, PET_KINDS } from "./kinds";
import { PetPicture } from "./pet-picture";

/** Every kind of pet, as the animal it is. */
export function PetKinds({
  chosen,
  disabled,
  onPick,
}: {
  chosen?: PetKind;
  disabled?: boolean;
  onPick: (kind: PetKind, dialog: HTMLDialogElement | null) => void;
}) {
  return (
    <ul className="mt-1 grid grid-cols-4 gap-1">
      {PET_KIND_VALUES.map((kind) => (
        <li key={kind}>
          <button
            type="button"
            className="press flex w-full cursor-pointer flex-col items-center gap-1 rounded-[18px] px-0.5 pt-2 pb-1.5 text-[13px] leading-4 font-semibold disabled:opacity-50 aria-pressed:bg-white aria-pressed:outline-[2.5px] aria-pressed:outline-foreground"
            aria-pressed={chosen && kind === chosen}
            disabled={disabled}
            onClick={({ currentTarget }) =>
              onPick(kind, currentTarget.closest("dialog"))
            }
          >
            <PetPicture kind={kind} className="h-14" />
            {PET_KINDS[kind].label}
          </button>
        </li>
      ))}
    </ul>
  );
}

/**
 * A new pet: a tap on the animal adds it, with the usual things for it on
 * its lists. Its own panel then opens, with the name ready to be typed.
 */
export function NewPet({ spaceKey }: { spaceKey: string }) {
  const [isPending, startTransition] = useTransition();
  return (
    <PetKinds
      disabled={isPending}
      onPick={(kind, dialog) =>
        startTransition(async () => {
          const petId = crypto.randomUUID();
          rememberAdded(petId);
          if (await saved(() => makePet(spaceKey, petId, kind))) {
            dialog?.close();
          } else rememberAdded(null);
        })
      }
    />
  );
}
