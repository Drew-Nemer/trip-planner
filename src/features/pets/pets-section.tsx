import { ChevronRight } from "lucide-react";
import { getSpace } from "@/features/spaces/queries";
import { setPetsOn } from "./actions";
import { PET_KINDS } from "./kinds";
import { AddPet, EditPet } from "./pet-sheets";
import { PetsOnOff } from "./pets-switch";
import { listPets } from "./queries";

/**
 * The household's pets, one row each. A pet added here is there on every
 * trip, with its lists and care notes. The switch turns all of it off for a
 * household with no pets to think about. It brings its own heading, so a
 * page only has to place it.
 */
export async function PetsSection({ spaceKey }: { spaceKey: string }) {
  const [space, pets] = await Promise.all([
    getSpace(spaceKey),
    listPets(spaceKey),
  ]);
  return (
    <section id="pets" className="mt-10">
      <PetsOnOff
        on={space.pets_on}
        name="Pets"
        onChange={setPetsOn.bind(null, spaceKey)}
        title={<h2 className="font-display text-2xl">Pets</h2>}
        whenOff={
          <p className="text-sm text-muted-foreground">
            {pets.length > 0
              ? "Nothing about pets shows on your trips. Your pets, their lists and notes are kept for when you switch this back on."
              : "Nothing about pets shows on your trips."}
          </p>
        }
        whenOn={
          <>
            <p className="text-sm text-muted-foreground">
              {pets.length === 0 && "No pets yet. "}
              Each trip gets a list of what a sitter needs, apart from your own
              packing.
            </p>
            {pets.length > 0 && (
              <ul className="mt-3 divide-y divide-border border-y border-border">
                {pets.map((pet) => {
                  const { icon: Icon, label } = PET_KINDS[pet.kind];
                  return (
                    <li key={pet.id}>
                      <EditPet
                        pet={pet}
                        spaceKey={spaceKey}
                        triggerClassName="flex min-h-14 w-full cursor-pointer items-center gap-3 py-2 text-left hover:bg-accent"
                        trigger={
                          <>
                            <span className="icon-tile tint-orange-600 grid size-9 shrink-0 place-items-center rounded-full">
                              <Icon className="size-5" aria-hidden />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-semibold">
                                {pet.name}
                              </span>
                              <span className="block text-sm text-muted-foreground">
                                {label}
                              </span>
                            </span>
                            <ChevronRight
                              className="size-4 shrink-0 text-muted-foreground"
                              aria-hidden
                            />
                          </>
                        }
                      />
                    </li>
                  );
                })}
              </ul>
            )}
            <div className="mt-3">
              <AddPet spaceKey={spaceKey} triggerClassName="btn btn-quiet" />
            </div>
          </>
        }
      />
    </section>
  );
}
