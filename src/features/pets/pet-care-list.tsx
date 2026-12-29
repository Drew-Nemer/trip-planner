import { ActionButton } from "@/components/action-button";
import { QuickAdd } from "@/components/quick-add";
import { addPetThings, addUsualThings } from "./actions";
import { careNotes, notYetListed, type PetOnTrip } from "./care";
import { PET_KINDS } from "./kinds";
import { EditPet } from "./pet-sheets";
import { PetThingRow } from "./pet-thing-row";

/**
 * What one pet needs on one trip: the list that goes with who looks after it
 * and, for a sitter, the care notes. Nothing for a pet with neither.
 */
export function PetCareList({
  view: { pet, list, things, left },
  spaceKey,
  tripId,
}: {
  view: PetOnTrip;
  spaceKey: string;
  tripId: string;
}) {
  if (!list) return null;
  const { label: kind, starter } = PET_KINDS[pet.kind];
  const notes = careNotes(pet);
  const usual = notYetListed(
    starter[list],
    things.map((thing) => thing.name),
  );

  return (
    <>
      <h3 className="mt-4 flex items-baseline justify-between gap-3 text-[15px] font-bold">
        {list === "sitter" ? "To leave out" : "To pack"}
        {things.length > 0 && (
          <span
            className={
              left > 0
                ? "text-(--to-pack-words,var(--destructive))"
                : "font-medium text-pine-deep"
            }
          >
            {left > 0 ? `${left} to go` : "All ready"}
          </span>
        )}
      </h3>
      <ul className="-ml-2.5">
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
      <div className="mt-2 pb-4">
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
            Start with the usual {kind.toLowerCase()} things
          </ActionButton>
        )}
      </div>
      {list === "sitter" && (
        <div className="border-t border-border py-1.5">
          <EditPet
            pet={pet}
            spaceKey={spaceKey}
            notesOpen
            triggerClassName="-mx-2 block w-[calc(100%+1rem)] cursor-pointer rounded-xl px-2 py-2.5 text-left hover:bg-accent"
            trigger={
              <>
                <span className="block text-[15px] font-bold">Care notes</span>
                {notes.map(({ label, text }) => (
                  <span key={label} className="mt-1.5 block text-[15px]">
                    <span className="text-muted-foreground">{label}: </span>
                    <span className="as-typed whitespace-pre-line">{text}</span>
                  </span>
                ))}
                {notes.length === 0 && (
                  <span className="mt-0.5 block text-[15px] text-muted-foreground">
                    Feeding, medication, vet
                  </span>
                )}
              </>
            }
          />
        </div>
      )}
    </>
  );
}
