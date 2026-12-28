import { MapPin, Pencil } from "lucide-react";
import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import { HeaderTiming } from "@/features/navigation/header-timing";
import { listTripLinks } from "@/features/navigation/queries";
import { MoreMenu } from "@/features/navigation/trip-menus";
import { TripNav } from "@/features/navigation/trip-nav";
import { listPets } from "@/features/pets/queries";
import { listStops } from "@/features/stops/queries";
import { deleteTrip, updateTrip } from "@/features/trips/actions";
import { getTrip } from "@/features/trips/queries";
import { TripForm } from "@/features/trips/trip-form";
import { formatDateRange } from "@/lib/dates";

/**
 * The frame around every area of a trip: its name and dates on top, and the
 * navigation, which sits at the bottom of a phone and at the side of
 * anything wider. A page fills a reading-width column unless its outermost
 * element is marked `data-wide`, which lets it spread into columns, and
 * into more of them on a large screen.
 */
export default async function TripLayout({
  params,
  children,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  children: ReactNode;
}) {
  const { spaceKey, tripId } = await params;
  const [trip, stops, trips, pets] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
    listTripLinks(spaceKey),
    listPets(spaceKey),
  ]);
  const hasPets = pets.length > 0;

  return (
    <div className="flex min-w-0 flex-1 flex-col pb-28 sm:pb-10 sm:pl-[6.5rem] lg:pl-72">
      <TripNav
        spaceKey={spaceKey}
        tripId={trip.id}
        tripName={trip.name}
        trips={trips}
        hasPets={hasPets}
      />
      <header className="mx-auto w-full max-w-5xl px-5 pt-4 sm:pt-6 lg:px-8 2xl:max-w-7xl">
        <div className="flex items-start justify-between gap-2">
          <h1 className="min-w-0 font-display text-3xl leading-tight sm:text-4xl">
            {trip.name}
          </h1>
          <div className="-mr-2 flex shrink-0 items-center">
            <Sheet
              title="Edit trip"
              triggerLabel="Edit trip"
              triggerClassName="grid size-11 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent"
              trigger={<Pencil className="size-5" />}
            >
              <TripForm
                action={updateTrip.bind(null, spaceKey, trip.id)}
                trip={trip}
                submitLabel="Save"
                footer={
                  <ConfirmButton
                    action={deleteTrip.bind(null, spaceKey, trip.id)}
                    confirmLabel="Delete everything in it"
                    pendingLabel="Deleting…"
                    careful
                  >
                    Delete trip
                  </ConfirmButton>
                }
              />
            </Sheet>
            <MoreMenu
              spaceKey={spaceKey}
              tripId={trip.id}
              trips={trips}
              hasPets={hasPets}
            />
          </div>
        </div>
        <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <span>{formatDateRange(trip.start_date, trip.end_date)}</span>
          {stops.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4 shrink-0" />
              {stops.map((stop) => stop.place).join(" → ")}
            </span>
          )}
          <HeaderTiming start={trip.start_date} end={trip.end_date} />
        </p>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pt-6 lg:px-8 2xl:max-w-7xl [&>*:not([data-wide])]:max-w-2xl">
        {children}
      </main>
    </div>
  );
}
