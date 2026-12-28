import { ChevronLeft, MapPin, Pencil } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import { listStops } from "@/features/stops/queries";
import { deleteTrip, updateTrip } from "@/features/trips/actions";
import { getTrip } from "@/features/trips/queries";
import { TripForm } from "@/features/trips/trip-form";
import { TripTabs } from "@/features/trips/trip-tabs";
import { TripTiming } from "@/features/trips/trip-timing";
import { formatDateRange } from "@/lib/dates";
import { routes } from "@/lib/routes";

export default async function TripLayout({
  params,
  children,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  children: ReactNode;
}) {
  const { spaceKey, tripId } = await params;
  const [trip, stops] = await Promise.all([
    getTrip(spaceKey, tripId),
    listStops(spaceKey, tripId),
  ]);

  return (
    <div className="flex flex-1 flex-col pb-24 sm:pb-10">
      <header className="mx-auto w-full max-w-2xl px-5 pt-5">
        <Link
          href={routes.space(spaceKey)}
          className="-ml-1.5 inline-flex min-h-11 items-center gap-0.5 text-sm font-medium text-muted-foreground hover:text-ink"
        >
          <ChevronLeft className="size-4" /> All trips
        </Link>
        <div className="mt-1 flex items-start justify-between gap-3">
          <h1 className="font-display text-4xl leading-tight">{trip.name}</h1>
          <Sheet
            title="Edit trip"
            triggerLabel="Edit trip"
            triggerClassName="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/50"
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
        </div>
        <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-muted-foreground">
          <span>{formatDateRange(trip.start_date, trip.end_date)}</span>
          {stops.length > 0 && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="size-4 shrink-0" />
              {stops.map((stop) => stop.place).join(" → ")}
            </span>
          )}
          <TripTiming start={trip.start_date} end={trip.end_date} />
        </p>
      </header>
      <TripTabs spaceKey={spaceKey} tripId={trip.id} />
      <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-6">
        {children}
      </main>
    </div>
  );
}
