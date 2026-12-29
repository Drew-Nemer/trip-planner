import { Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import { NamePlate } from "@/components/kit/day";
import { AddButton } from "@/features/navigation/add-button";
import { TitleBar } from "@/features/navigation/title-bar";
import { setPetCare, setTripPetsOn } from "@/features/pets/actions";
import { petProgress, petsStanding, sitterMessage } from "@/features/pets/care";
import { HouseNotes } from "@/features/pets/house-notes";
import { PetCareList } from "@/features/pets/pet-care-list";
import { PetPicture } from "@/features/pets/pet-picture";
import { AddPet, EditPet, NewPetForm } from "@/features/pets/pet-sheets";
import { PetsStage } from "@/features/pets/pets-stage";
import { PetsSwitch } from "@/features/pets/pets-switch";
import { getPetCare } from "@/features/pets/queries";
import { SendToSitter } from "@/features/pets/send-to-sitter";
import {
  SceneAndPanel,
  SHADOW,
  STANDS,
} from "@/features/pictures/scene-and-panel";
import { getSpace } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Pets" };

/**
 * The pets on one trip, standing where they will be: who looks after each,
 * what to leave out or pack for it, and the words to send a sitter. None of
 * it is part of the packing list.
 */
export default async function PetsPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const [trip, space, pets] = await Promise.all([
    getTrip(spaceKey, tripId),
    getSpace(spaceKey),
    getPetCare(spaceKey, tripId),
  ]);
  const standing = petsStanding(space, trip);
  const on = standing === "on" && pets.length > 0;
  const { ready, total, done } = petProgress(pets);
  // With one pet the panel already says it.
  const progress =
    pets.length > 1 && total > 0
      ? done
        ? "All ready"
        : `${total - ready} to get ready`
      : undefined;
  const line =
    pets.length > 0
      ? {
          on: progress,
          "trip-off": "Off for this trip",
          "household-off": "Off for every trip",
        }[standing]
      : undefined;
  const message = on
    ? sitterMessage({
        start: trip.start_date,
        end: trip.end_date,
        pets,
        houseNotes: space.sitter_notes,
      })
    : null;

  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        title="Pets"
        line={line}
        tools={
          pets.length > 0 && (
            <PetsSwitch
              on={on}
              name="Pets on this trip"
              onChange={setTripPetsOn.bind(null, spaceKey, trip.id)}
            />
          )
        }
        add={
          message ? (
            <SendToSitter message={message} />
          ) : (
            (on || pets.length === 0) && (
              <AddButton adds="Pet" title="Add a pet">
                <NewPetForm spaceKey={spaceKey} />
              </AddButton>
            )
          )
        }
      />
      <div className="flex flex-1 flex-col pb-[calc(var(--frame-bottom)+0.625rem)] md:pb-3">
        {on ? (
          <PetsStage
            onCare={setPetCare.bind(null, spaceKey, trip.id)}
            house={
              <HouseNotes spaceKey={spaceKey} notes={space.sitter_notes} />
            }
            // The strip's own button adds when there is no sitter to write to.
            add={
              message && (
                <AddPet
                  spaceKey={spaceKey}
                  triggerClassName={cn(STANDS, "min-h-11 justify-end")}
                  trigger={
                    <NamePlate empty className="flex! items-center gap-1">
                      <Plus className="size-3.5" strokeWidth={3} aria-hidden />
                      Pet
                    </NamePlate>
                  }
                />
              )
            }
            pets={pets.map((view) => ({
              id: view.pet.id,
              name: view.pet.name,
              kind: view.pet.kind,
              care: view.care,
              left: view.left,
              edit: (
                <EditPet
                  pet={view.pet}
                  spaceKey={spaceKey}
                  triggerLabel={`Edit ${view.pet.name}`}
                  triggerClassName="press -mr-2.5 grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl text-muted-foreground hover:bg-accent"
                  trigger={<Pencil className="size-4.5" aria-hidden />}
                />
              ),
              list: (
                <PetCareList view={view} spaceKey={spaceKey} tripId={trip.id} />
              ),
            }))}
          />
        ) : (
          <SceneAndPanel
            scene="countryside"
            stands={
              pets.length === 0 ? (
                <div className="mx-auto">
                  <AddPet
                    spaceKey={spaceKey}
                    triggerClassName={STANDS}
                    trigger={
                      <>
                        <Pale kind="cat" />
                        <NamePlate empty className="mt-1.5">
                          Add a pet
                        </NamePlate>
                      </>
                    }
                  />
                </div>
              ) : (
                <ul className="mx-auto flex shrink-0 items-end gap-3 lg:gap-8">
                  {pets.map(({ pet }) => (
                    <li
                      key={pet.id}
                      className="flex shrink-0 flex-col items-center"
                    >
                      <Pale kind={pet.kind} />
                      <NamePlate empty className="mt-1.5 max-w-32!">
                        <span className="as-typed">{pet.name}</span>
                      </NamePlate>
                    </li>
                  ))}
                </ul>
              )
            }
          />
        )}
      </div>
    </>
  );
}

/** An animal that isn't there yet, or is switched off. */
function Pale({
  kind,
}: {
  kind: React.ComponentProps<typeof PetPicture>["kind"];
}) {
  return (
    <span className={cn(SHADOW, "opacity-45 grayscale before:-bottom-1")}>
      <PetPicture kind={kind} className="relative h-24 px-1 lg:h-44 lg:px-3" />
    </span>
  );
}
