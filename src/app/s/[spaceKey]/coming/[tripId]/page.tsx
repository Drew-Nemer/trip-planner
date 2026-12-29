import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { frost } from "@/components/kit/day/frost";
import { crowdOf } from "@/features/first-look/crowd";
import { ScenePage } from "@/features/first-look/scene-page";
import { Stander } from "@/features/first-look/stander";
import { addToTrip, nameSender } from "@/features/invite/actions";
import { CloseToTrip } from "@/features/invite/close-to-trip";
import { WhoIsComing } from "@/features/invite/who-is-coming";
import { tripHome } from "@/features/navigation/trip-home";
import { freshHair } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { listTrips } from "@/features/trips/queries";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Who’s coming" };

/** Who is coming on a trip: the one place to add and to invite people. */
export default async function ComingPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const [trips, me] = await Promise.all([listTrips(spaceKey), getMe(spaceKey)]);
  const trip = trips.find((each) => each.id === tripId);
  if (!trip) notFound();
  const [{ scene, people }, home] = await Promise.all([
    crowdOf(spaceKey, trip),
    tripHome(spaceKey, trip),
  ]);

  return (
    <ScenePage scene={scene}>
      <header
        className={cn(
          frost("button"),
          "flex min-h-14 items-center rounded-[1.25rem] py-1 pr-1.5 pl-5",
        )}
      >
        <h1 className="min-w-0 flex-1 font-display text-2xl leading-7 italic">
          Who’s coming
        </h1>
        <CloseToTrip spaceKey={spaceKey} tripId={trip.id} home={home} />
      </header>
      <WhoIsComing
        spaceKey={spaceKey}
        trip={{ id: trip.id, name: trip.name }}
        people={people.map(({ id, name, figure, looks }) => ({
          id,
          name,
          figure: <Stander looks={looks} figure={figure} tall={400} />,
        }))}
        me={me?.id ?? null}
        onAdd={addToTrip.bind(null, spaceKey)}
        onName={nameSender.bind(null, spaceKey)}
        newcomer={{ hair: freshHair(people.map(({ figure }) => figure.hair)) }}
      />
    </ScenePage>
  );
}
