import { PawPrint } from "lucide-react";
import type { Metadata } from "next";
import { ActionButton } from "@/components/action-button";
import { Empty } from "@/components/empty";
import { TitleBar } from "@/features/navigation/title-bar";
import { setPetsOn, setTripPetsOn } from "@/features/pets/actions";
import {
  nameList,
  petProgress,
  petsStanding,
  sitterMessage,
  whoIsWhere,
} from "@/features/pets/care";
import { HouseNotes } from "@/features/pets/house-notes";
import { PetBlock } from "@/features/pets/pet-block";
import { AddPet } from "@/features/pets/pet-sheets";
import { PetsOnOff } from "@/features/pets/pets-switch";
import { getPetCare } from "@/features/pets/queries";
import { SendToSitter } from "@/features/pets/send-to-sitter";
import { getSpace } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";

export const metadata: Metadata = { title: "Pets" };

/**
 * The pets on one trip: who looks after each, what to leave out or pack for
 * it, and the words to send a sitter. None of it is part of the packing list.
 */
type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
};

export default async function PetsPage(props: Props) {
  const { spaceKey, tripId } = await props.params;
  return (
    <>
      <TitleBar spaceKey={spaceKey} tripId={tripId} title="Pets" />
      <Pets {...props} />
    </>
  );
}

async function Pets({ params }: Props) {
  const { spaceKey, tripId } = await params;
  const [trip, space, pets] = await Promise.all([
    getTrip(spaceKey, tripId),
    getSpace(spaceKey),
    getPetCare(spaceKey, tripId),
  ]);

  const standing = petsStanding(space, trip);

  if (standing === "household-off") {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground">
          Pets are switched off for your household, so nothing about them shows
          on your trips. Your pets, their lists and notes are kept.
        </p>
        <ActionButton
          action={setPetsOn.bind(null, spaceKey, true)}
          className="btn btn-primary"
        >
          Switch pets back on
        </ActionButton>
      </div>
    );
  }

  if (pets.length === 0) {
    return (
      <Empty
        icon={PawPrint}
        title="No pets yet"
        action={
          <AddPet spaceKey={spaceKey} triggerClassName="btn btn-primary" />
        }
      >
        Who stays home, and what the sitter needs: food, litter, hay, care
        notes. Never mixed with your own packing.
      </Empty>
    );
  }

  const { ready, total, done } = petProgress(pets);
  const message = sitterMessage({
    start: trip.start_date,
    end: trip.end_date,
    pets,
    houseNotes: space.sitter_notes,
  });

  return (
    <div className="space-y-3">
      <PetsOnOff
        on={standing === "on"}
        name="Pets on this trip"
        label="On this trip"
        onChange={setTripPetsOn.bind(null, spaceKey, trip.id)}
        title={
          <p className="min-w-0 text-sm text-muted-foreground">
            {standing === "on" && whoIsWhere(pets)}
          </p>
        }
        whenOff={
          <p className="text-muted-foreground">
            Nothing to arrange for {nameList(pets.map(({ pet }) => pet.name))}{" "}
            on this trip. Switch it back on and the lists are as you left them.
          </p>
        }
        whenOn={
          <div className="space-y-6">
            <div className="space-y-3">
              {message && <SendToSitter message={message} />}
              {total > 0 && (
                <div>
                  <p className="mb-1.5 text-sm font-medium">
                    {done ? "All ready" : `${ready} of ${total} ready`}
                  </p>
                  <div className="h-1.5 overflow-hidden rounded-full bg-secondary">
                    <div
                      className="h-full rounded-full bg-brand transition-[width]"
                      style={{ width: `${(ready / total) * 100}%` }}
                    />
                  </div>
                </div>
              )}
            </div>

            {pets.map((view) => (
              <PetBlock
                key={view.pet.id}
                view={view}
                spaceKey={spaceKey}
                tripId={trip.id}
              />
            ))}

            {message && (
              <HouseNotes spaceKey={spaceKey} notes={space.sitter_notes} />
            )}

            <AddPet spaceKey={spaceKey} triggerClassName="btn btn-quiet" />
          </div>
        }
      />
    </div>
  );
}
