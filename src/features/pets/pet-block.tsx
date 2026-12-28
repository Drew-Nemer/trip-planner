import { ActionButton } from "@/components/action-button";
import { QuickAdd } from "@/components/quick-add";
import {
  addPetThings,
  addUsualThings,
  setPetCare,
} from "@/features/pets/actions";
import { careNotes, notYetListed, type PetOnTrip } from "./care";
import { CareSwitch } from "./care-switch";
import { PET_KINDS } from "./kinds";
import { EditPet } from "./pet-sheets";
import { PetThingRow } from "./pet-thing-row";

/**
 * One pet on one trip: who looks after it, then the list that goes with
 * that and, for a sitter, the care notes. The list is one surface, as a
 * thing you hand over.
 */
export function PetBlock({
  view: { pet, care, list, things, left },
  spaceKey,
  tripId,
}: {
  view: PetOnTrip;
  spaceKey: string;
  tripId: string;
}) {
  const { icon: Icon, label: kind, starter } = PET_KINDS[pet.kind];
  const notes = careNotes(pet);
  const usual = list
    ? notYetListed(
        starter[list],
        things.map((thing) => thing.name),
      )
    : [];

  return (
    <section aria-label={pet.name} className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <EditPet
          pet={pet}
          spaceKey={spaceKey}
          triggerLabel={`Edit ${pet.name}`}
          triggerClassName="flex min-h-11 min-w-0 cursor-pointer items-center gap-2.5 text-left"
          trigger={
            <>
              <span className="icon-tile tint-orange-600 grid size-10 shrink-0 place-items-center rounded-full">
                <Icon className="size-5" aria-hidden />
              </span>
              <span className="min-w-0 truncate font-display text-2xl">
                {pet.name}
              </span>
            </>
          }
        />
        <CareSwitch
          name={pet.name}
          care={care}
          onChange={setPetCare.bind(null, spaceKey, tripId, pet.id)}
        />
      </div>

      {list && (
        <div className="card px-1 pt-3 pb-1">
          <h3 className="flex items-center gap-2 px-3 pb-1 text-sm font-semibold">
            {list === "sitter" ? "For the sitter" : `To pack for ${pet.name}`}
            {things.length > 0 && (
              <span className="ml-auto font-normal text-muted-foreground">
                {left === 0 ? "Ready" : `${left} to go`}
              </span>
            )}
          </h3>
          <ul>
            {things.map((thing) => (
              <PetThingRow
                key={thing.id}
                thing={thing}
                petName={pet.name}
                spaceKey={spaceKey}
                tripId={tripId}
              />
            ))}
          </ul>
          <div className="mt-1 border-t border-border px-2 pt-2 pb-1.5">
            <QuickAdd
              onAdd={addPetThings.bind(null, spaceKey, pet.id, list)}
              label={`Add to ${pet.name}’s list`}
              placeholder={
                list === "sitter"
                  ? "Hay, litter, 6 cans of food"
                  : "Carrier, bowls, blanket"
              }
            />
            {things.length === 0 && usual.length > 0 && (
              <ActionButton
                action={addUsualThings.bind(null, spaceKey, pet.id, list)}
                className="btn btn-quiet mt-2"
              >
                Or start with the usual {kind.toLowerCase()} things
              </ActionButton>
            )}
          </div>

          {list === "sitter" && (
            <EditPet
              pet={pet}
              spaceKey={spaceKey}
              notesOpen
              triggerClassName="mt-1 block w-full cursor-pointer border-t border-border px-3 py-3 text-left hover:bg-accent"
              trigger={
                notes.length > 0 ? (
                  <span className="block space-y-1.5">
                    {notes.map(({ label, text }) => (
                      <span key={label} className="block">
                        <span className="eyebrow block">{label}</span>
                        <span className="as-typed block whitespace-pre-line text-sm">
                          {text}
                        </span>
                      </span>
                    ))}
                  </span>
                ) : (
                  <span className="text-sm text-muted-foreground">
                    Add feeding, medication and vet notes
                  </span>
                )
              }
            />
          )}
        </div>
      )}
    </section>
  );
}
