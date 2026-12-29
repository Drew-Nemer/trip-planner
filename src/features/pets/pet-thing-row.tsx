import { Pencil } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import { removePetThing, renamePetThing, setPetThingReady } from "./actions";
import type { PetThing } from "./care";
import { ReadyToggle } from "./ready-toggle";

/** One thing on a pet's list: a tap makes it ready, the pencil changes it. */
export function PetThingRow({
  thing,
  petName,
  spaceKey,
  tripId,
}: {
  thing: PetThing;
  petName: string;
  spaceKey: string;
  tripId: string;
}) {
  return (
    <li className="flex items-center">
      <ReadyToggle
        name={thing.name}
        ready={thing.ready}
        onChange={setPetThingReady.bind(null, spaceKey, tripId, thing.id)}
      />
      <Sheet
        title={`${petName}’s list`}
        triggerLabel={`Edit ${thing.name}`}
        triggerClassName="press -mr-2.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground hover:bg-accent"
        trigger={<Pencil className="size-4" aria-hidden />}
      >
        <ActionForm
          action={renamePetThing.bind(null, spaceKey, thing.id)}
          submitLabel="Save"
          className="space-y-4"
          footer={
            <ConfirmButton
              action={removePetThing.bind(null, spaceKey, thing.id)}
              confirmLabel="Tap again to remove"
            >
              Remove
            </ConfirmButton>
          }
        >
          <Field label="What" hint="kept for every trip">
            <input
              name="name"
              className="input"
              required
              maxLength={120}
              defaultValue={thing.name}
            />
          </Field>
        </ActionForm>
      </Sheet>
    </li>
  );
}
