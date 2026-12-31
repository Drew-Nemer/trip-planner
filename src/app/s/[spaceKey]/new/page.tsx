import { X } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { NewTrip } from "@/features/first-look/new-trip";
import { SCENE_CORNER, SceneTop } from "@/features/first-look/scene-page";
import { listTripLinks } from "@/features/navigation/queries";
import { BackToTrip } from "@/features/navigation/trip-place";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import { lookInto, startFromOld } from "@/features/trips/from-old/actions";
import { listOldTrips } from "@/features/trips/from-old/read";
import { startTrip } from "@/features/welcome/actions";
import { routes } from "@/lib/routes";
import { visitorNow } from "@/lib/visitor-clock";

export const metadata: Metadata = { title: "New trip" };

/**
 * One line for where and one button for the days, in the trip's scenery, and
 * the trips that are over, to start from one of them.
 * Closing it leads back to the trip it was opened from, or to all of them.
 */
export default async function NewTripPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string }>;
  searchParams: Promise<{ trip?: string }>;
}) {
  const { spaceKey } = await params;
  const { trip: tripId } = await searchParams;
  const [people, me, trips, oldTrips] = await Promise.all([
    listPeople(spaceKey),
    getMe(spaceKey),
    tripId ? listTripLinks(spaceKey) : [],
    visitorNow().then((now) =>
      listOldTrips(spaceKey, now?.slice(0, 10) ?? null),
    ),
  ]);
  const cameFrom = trips.find((trip) => trip.id === tripId);
  const close = {
    "aria-label": "Close",
    className: SCENE_CORNER,
    children: <X className="size-5" aria-hidden />,
  };
  return (
    <NewTrip
      title="Where to?"
      top={
        <SceneTop
          end={
            cameFrom ? (
              <BackToTrip spaceKey={spaceKey} trip={cameFrom} {...close} />
            ) : (
              <Link href={routes.space(spaceKey)} {...close} />
            )
          }
        />
      }
      figure={figureOf((me ?? people[0])?.avatar ?? null)}
      onStart={startTrip.bind(null, spaceKey)}
      old={{
        trips: oldTrips,
        lookInto: lookInto.bind(null, spaceKey),
        onStart: startFromOld.bind(null, spaceKey),
      }}
    />
  );
}
