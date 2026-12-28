import { PET_KINDS } from "./kinds";
import { AddPet, EditPet } from "./pet-sheets";
import { listPets } from "./queries";

/**
 * The household's pets, on its home page beside the people. A pet added
 * here is there on every trip, with its lists and care notes.
 */
export async function PetsSection({ spaceKey }: { spaceKey: string }) {
  const pets = await listPets(spaceKey);
  return (
    <section id="pets" className="mt-10">
      <h2 className="font-display text-2xl">Pets</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Each trip gets a list of what a sitter needs, apart from your own
        packing.
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {pets.map((pet) => {
          const Icon = PET_KINDS[pet.kind].icon;
          return (
            <li key={pet.id}>
              <EditPet
                pet={pet}
                spaceKey={spaceKey}
                triggerLabel={`Edit ${pet.name}`}
                triggerClassName="chip cursor-pointer hover:border-primary/40"
                trigger={
                  <>
                    <Icon className="size-4" aria-hidden />
                    {pet.name}
                  </>
                }
              />
            </li>
          );
        })}
        <li>
          <AddPet
            spaceKey={spaceKey}
            triggerClassName="chip cursor-pointer border-dashed text-muted-foreground hover:border-primary/40"
          >
            Add
          </AddPet>
        </li>
      </ul>
    </section>
  );
}
