import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { RememberSpace } from "@/components/resume-link";
import { BackToTrip } from "@/features/navigation/trip-place";
import { PetsSection } from "@/features/pets/pets-section";
import { BagsSection } from "@/features/profile/bags-section";
import { PastTrips } from "@/features/profile/past-trips";
import { PeopleSection } from "@/features/profile/people-section";
import { SettingsSection } from "@/features/profile/settings-section";
import { RemindersSection } from "@/features/reminders/reminders-section";
import { HomeSection } from "@/features/spaces/home-section";
import { getMe } from "@/features/spaces/me";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { listTrips } from "@/features/trips/queries";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Profile" };

/**
 * One home for what the household reuses on every trip: its people and how
 * they are drawn, its bags and pets, and its settings, with the trips already taken
 * at the end. It opens with the private link alone; nothing here needs
 * signing in.
 */
export default async function ProfilePage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string }>;
  searchParams: Promise<{ who?: string; trip?: string }>;
}) {
  const { spaceKey } = await params;
  const { who, trip: tripId } = await searchParams;
  const space = await getSpace(spaceKey);
  const [people, trips, me] = await Promise.all([
    listPeople(spaceKey),
    listTrips(spaceKey),
    getMe(spaceKey),
  ]);
  // Opened from inside a trip, the way back leads to that trip.
  const cameFrom = trips.find((trip) => trip.id === tripId);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[calc(1rem+var(--safe-top))] pb-16 sm:pt-[calc(1.5rem+var(--safe-top))]">
      <RememberSpace spaceKey={spaceKey} />
      {cameFrom ? (
        <BackToTrip
          spaceKey={spaceKey}
          trip={cameFrom}
          className="tool -ml-2.5 max-w-full"
        >
          <ArrowLeft className="size-4 shrink-0" aria-hidden />
          <span className="as-typed truncate">{cameFrom.name}</span>
        </BackToTrip>
      ) : (
        <Link href={routes.space(spaceKey)} className="tool -ml-2.5 max-w-full">
          <ArrowLeft className="size-4 shrink-0" aria-hidden />
          All trips
        </Link>
      )}
      <p className="eyebrow mt-3">
        <span className="as-typed">{space.name}</span>
      </p>
      <h1 className="mt-1 font-display text-4xl">Profile</h1>

      <PeopleSection
        spaceKey={spaceKey}
        people={people}
        me={me}
        who={who}
        tripId={cameFrom?.id}
      />
      <BagsSection spaceKey={spaceKey} people={people} />
      <PetsSection spaceKey={spaceKey} />
      <HomeSection spaceKey={spaceKey} />
      <RemindersSection spaceKey={spaceKey} />
      <SettingsSection spaceKey={spaceKey} space={space} />

      <section id="trips" className="mt-10 scroll-mt-6">
        <h2 className="font-display text-2xl">Past trips</h2>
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
      </section>
    </main>
  );
}
