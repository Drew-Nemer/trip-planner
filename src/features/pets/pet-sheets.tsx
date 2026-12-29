import { Plus } from "lucide-react";
import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import type { Pet } from "@/lib/database.types";
import { addPet, removePet, updatePet } from "./actions";
import { PetForm } from "./pet-form";

/** The panel for one pet: its name, kind and care notes, and removing it. */
export function EditPet({
  pet,
  spaceKey,
  trigger,
  triggerClassName,
  triggerLabel,
  notesOpen,
}: {
  pet: Pet;
  spaceKey: string;
  trigger: ReactNode;
  triggerClassName: string;
  /** For a trigger that shows only the name or a picture. */
  triggerLabel?: string;
  notesOpen?: boolean;
}) {
  return (
    <Sheet
      title={pet.name}
      triggerLabel={triggerLabel}
      triggerClassName={triggerClassName}
      trigger={trigger}
    >
      <PetForm
        action={updatePet.bind(null, spaceKey, pet.id)}
        pet={pet}
        notesOpen={notesOpen}
        footer={
          <ConfirmButton
            action={removePet.bind(null, spaceKey, pet.id)}
            confirmLabel={`Remove ${pet.name} and their lists`}
            pendingLabel="Removing…"
            careful
          >
            Remove
          </ConfirmButton>
        }
      />
    </Sheet>
  );
}

/** A new pet, with its usual things listed unless that is unticked. */
export function NewPetForm({ spaceKey }: { spaceKey: string }) {
  return <PetForm action={addPet.bind(null, spaceKey)} />;
}

/** The button that adds a pet to the household. */
export function AddPet({
  spaceKey,
  triggerClassName,
  trigger = (
    <>
      <Plus className="size-4" aria-hidden /> Add a pet
    </>
  ),
}: {
  spaceKey: string;
  triggerClassName: string;
  trigger?: ReactNode;
}) {
  return (
    <Sheet
      title="Add a pet"
      triggerClassName={triggerClassName}
      trigger={trigger}
    >
      <NewPetForm spaceKey={spaceKey} />
    </Sheet>
  );
}
