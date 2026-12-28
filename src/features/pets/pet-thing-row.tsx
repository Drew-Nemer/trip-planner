import { ActionForm } from "@/components/action-form";
import { CheckToggle } from "@/components/check-toggle";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import { removePetThing, renamePetThing, setPetThingReady } from "./actions";
import type { PetThing } from "./care";

/** One thing on a pet's list: tick it for this trip, or tap it to change it. */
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
      <CheckToggle
        checked={thing.ready}
        onChange={setPetThingReady.bind(null, spaceKey, tripId, thing.id)}
        label={`${thing.name} ready`}
      />
      <Sheet
        title={`${petName}’s list`}
        triggerClassName="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center py-2 pr-3 text-left"
        trigger={
          <span
            className={`truncate ${thing.ready ? "text-muted-foreground line-through" : ""}`}
          >
            {thing.name}
          </span>
        }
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
