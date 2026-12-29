import type { Metadata } from "next";
import { RememberSpace } from "@/components/resume-link";
import { canKeepCopies } from "@/features/copies/queries";
import { AddButton } from "@/features/navigation/add-button";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { BagChoices } from "@/features/packing/add-bag";
import { NewPetForm } from "@/features/pets/new-pet-form";
import { PetPicture } from "@/features/pets/pet-picture";
import { PetsSection } from "@/features/pets/pets-section";
import { BagPicture } from "@/features/pictures/bag-picture";
import { AddChoices } from "@/features/profile/add-choices";
import { BagsSection } from "@/features/profile/bags-section";
import { PastTrips } from "@/features/profile/past-trips";
import {
  NewPersonForm,
  PeopleSection,
} from "@/features/profile/people-section";
import { ProfileLayout } from "@/features/profile/profile-layout";
import {
  BackFromProfile,
  ProfileStrip,
} from "@/features/profile/profile-strip";
import { SettingsSection } from "@/features/profile/settings-section";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { listTrips } from "@/features/trips/queries";

export const metadata: Metadata = { title: "Profile" };

/**
 * One home for what the household reuses on every trip: its people and how
 * they are drawn, where they live, its bags and pets, and its settings. It
 * opens with the private link alone; nothing here needs signing in.
 */
export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string }>;
  searchParams: Promise<{ trip?: string }>;
}) {
  const { spaceKey } = await params;
  const { trip: tripId } = await searchParams;
  const space = await getSpace(spaceKey);
  const [people, trips, me, hasCopies] = await Promise.all([
    listPeople(spaceKey),
    listTrips(spaceKey),
    getMe(spaceKey),
    canKeepCopies(spaceKey),
  ]);

  return (
    <>
      <RememberSpace spaceKey={spaceKey} name={space.name} />
      <ProfileLayout
        strip={
          <ProfileStrip
            back={
              <BackFromProfile
                spaceKey={spaceKey}
                cameFrom={trips.find((trip) => trip.id === tripId)}
              />
            }
            title="Profile"
            line={space.name}
            add={
              <AddButton title="Add to the household">
                <AddChoices
                  choices={[
                    {
                      name: "Person",
                      picture: (
                        <CroquisFigure
                          looks={[]}
                          label=""
                          crop="face"
                          className="size-20 rounded-full"
                          {...figureOf(null)}
                        />
                      ),
                      form: <NewPersonForm spaceKey={spaceKey} />,
                    },
                    {
                      name: "Bag",
                      picture: (
                        <BagPicture bag={{ kind: "suitcase", color: null }} />
                      ),
                      form: <BagChoices spaceKey={spaceKey} />,
                    },
                    {
                      name: "Pet",
                      picture: <PetPicture kind="dog" className="h-18" />,
                      form: <NewPetForm spaceKey={spaceKey} />,
                    },
                  ]}
                />
              </AddButton>
            }
          />
        }
        people={
          <PeopleSection
            spaceKey={spaceKey}
            space={space}
            people={people}
            me={me}
            tripId={tripId}
          />
        }
      >
        <BagsSection spaceKey={spaceKey} people={people} />
        <PetsSection spaceKey={spaceKey} />
        <SettingsSection
          spaceKey={spaceKey}
          space={space}
          hasCopies={hasCopies}
          pastTrips={
            <PastTrips
              spaceKey={spaceKey}
              trips={trips.map((trip) => ({
                id: trip.id,
                name: trip.name,
                start_date: trip.start_date,
                end_date: trip.end_date,
                places: trip.places,
                packed: trip.packed,
                toPack: trip.toPack,
              }))}
            />
          }
        />
      </ProfileLayout>
    </>
  );
}
