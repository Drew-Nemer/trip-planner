import type { Metadata } from "next";
import { TitleBar } from "@/features/navigation/title-bar";
import { petProgress, sitterMessage, whoIsWhere } from "@/features/pets/care";
import { HouseNotes } from "@/features/pets/house-notes";
import { PetBlock } from "@/features/pets/pet-block";
import { AddPet } from "@/features/pets/pet-sheets";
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

  if (pets.length === 0) {
    return (
      <div className="space-y-4">
        <p className="text-muted-foreground">
          Add who stays behind and each trip gets a list of what the sitter
          needs: food, litter, hay, care notes. It never mixes with your own
          packing.
        </p>
        <AddPet spaceKey={spaceKey} triggerClassName="btn btn-primary" />
      </div>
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
    <div className="space-y-6">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm text-muted-foreground">{whoIsWhere(pets)}</p>
          </div>
          {message && <SendToSitter message={message} />}
        </div>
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

      {message && <HouseNotes spaceKey={spaceKey} notes={space.sitter_notes} />}

      <AddPet spaceKey={spaceKey} triggerClassName="btn btn-quiet" />
    </div>
  );
}
