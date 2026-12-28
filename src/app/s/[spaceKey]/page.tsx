import { MapPin, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { RememberSpace } from "@/components/resume-link";
import { Sheet } from "@/components/sheet";
import { ProfileLink } from "@/features/profile/profile-link";
import { getSpace, listPeople } from "@/features/spaces/queries";
import { createTrip } from "@/features/trips/actions";
import { listTrips } from "@/features/trips/queries";
import { TripForm } from "@/features/trips/trip-form";
import { TripTiming } from "@/features/trips/trip-timing";
import { APP_NAME } from "@/lib/app";
import { formatDateRange } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Trips" };

export default async function SpacePage({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  const space = await getSpace(spaceKey);
  const [trips, people] = await Promise.all([
    listTrips(spaceKey),
    listPeople(spaceKey),
  ]);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-5 py-8">
      <RememberSpace spaceKey={spaceKey} />
      <div className="flex min-h-11 items-center justify-between gap-3">
        <p className="eyebrow">{APP_NAME}</p>
        <ProfileLink spaceKey={spaceKey} people={people} />
      </div>
      <h1 className="mt-1 font-display text-4xl">{space.name}</h1>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-display text-2xl">Trips</h2>
          <Sheet
            title="New trip"
            triggerClassName="btn btn-primary"
            trigger={
              <>
                <Plus className="size-4" /> New trip
              </>
            }
          >
            <TripForm
              action={createTrip.bind(null, spaceKey)}
              submitLabel="Create trip"
            />
          </Sheet>
        </div>

        {trips.length === 0 ? (
          <p className="card p-6 text-muted-foreground">
            No trips yet. Create one and start with whatever you know: a name
            and rough dates are enough.
          </p>
        ) : (
          <ul className="space-y-3">
            {trips.map((trip) => (
              <li key={trip.id}>
                <Link
                  href={routes.overview(spaceKey, trip.id)}
                  className="card block p-5 transition-colors hover:border-pine/40"
                >
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-display text-2xl leading-tight">
                      {trip.name}
                    </h3>
                    <TripTiming start={trip.start_date} end={trip.end_date} />
                  </div>
                  <p className="mt-1 text-muted-foreground">
                    {formatDateRange(trip.start_date, trip.end_date)}
                  </p>
                  {trip.places.length > 0 && (
                    <p className="mt-0.5 flex items-center gap-1.5 text-muted-foreground">
                      <MapPin className="size-4 shrink-0" />
                      {trip.places.join(" → ")}
                    </p>
                  )}
                  {trip.toPack > 0 && (
                    <div className="mt-4">
                      <div className="h-1.5 overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full rounded-full bg-pine"
                          style={{
                            width: `${(trip.packed / trip.toPack) * 100}%`,
                          }}
                        />
                      </div>
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        {trip.packed} of {trip.toPack} packed
                      </p>
                    </div>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
