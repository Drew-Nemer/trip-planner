"use client";

import { addPet } from "./actions";
import { PetForm } from "./pet-form";

let lastName: FormDataEntryValue | null = null;

/** Whether a pet that has just appeared was added on this screen. */
export function isAddedHere(name: string) {
  return typeof lastName === "string" && lastName.trim() === name;
}

/** A new pet, with its usual things listed unless that is unticked. */
export function NewPetForm({ spaceKey }: { spaceKey: string }) {
  return (
    <PetForm
      action={(formData) => {
        lastName = formData.get("name");
        return addPet(spaceKey, formData);
      }}
    />
  );
}
