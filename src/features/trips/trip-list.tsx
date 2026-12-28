import { ChevronDown, ChevronRight, MapPin } from "lucide-react";
import Link from "next/link";
import { formatDateRange } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { sortTrips } from "./order";
import type { TripSummary } from "./queries";
import { TripTiming } from "./trip-timing";

/** The trip under way or coming up, with room for where and how far along. */
function NextTrip({ spaceKey, trip }: { spaceKey: string; trip: TripSummary }) {
  return (
    <Link
      href={routes.overview(spaceKey, trip.id)}
      className="card press block p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 className="font-display text-3xl leading-tight">{trip.name}</h2>
        <TripTiming start={trip.start_date} end={trip.end_date} />
      </div>
      <p className="mt-1 text-muted-foreground">
        {formatDateRange(trip.start_date, trip.end_date)}
      </p>
      {trip.places.length > 0 && (
        <p className="mt-0.5 flex items-center gap-1.5 text-muted-foreground">
          <MapPin className="size-4 shrink-0" aria-hidden />
          {trip.places.join(" → ")}
        </p>
      )}
      {trip.toPack > 0 && (
        <div className="mt-4">
          <div className="h-1.5 overflow-hidden rounded-full bg-line">
            <div
              className="h-full rounded-full bg-pine"
              style={{ width: `${(trip.packed / trip.toPack) * 100}%` }}
            />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {trip.packed} of {trip.toPack} packed
            {trip.repacking_since && " to go home"}
          </p>
        </div>
      )}
    </Link>
  );
}

/** The other trips, a line each. */
function TripRows({
  spaceKey,
  trips,
}: {
  spaceKey: string;
  trips: TripSummary[];
}) {
  return (
    <ul className="divide-y divide-line">
      {trips.map((trip) => (
        <li key={trip.id}>
          <Link
            href={routes.overview(spaceKey, trip.id)}
            className="press flex min-h-16 items-center gap-3 px-1 py-2.5"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-semibold">{trip.name}</span>
              <span className="block truncate text-sm text-muted-foreground">
                {[
                  formatDateRange(trip.start_date, trip.end_date),
                  ...trip.places.slice(0, 1),
                ].join(" · ")}
              </span>
            </span>
            <TripTiming start={trip.start_date} end={trip.end_date} />
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * A household's trips. The next one leads, so opening the app on the way out
 * of the door takes one tap, and past trips fold away under the rest.
 */
export function TripList({
  spaceKey,
  trips,
  today,
}: {
  spaceKey: string;
  trips: TripSummary[];
  today: string | null;
}) {
  const { next, later, past } = sortTrips(trips, today);
  return (
    <div className="space-y-4">
      {next && <NextTrip spaceKey={spaceKey} trip={next} />}
      {later.length > 0 && <TripRows spaceKey={spaceKey} trips={later} />}
      {past.length > 0 && (
        <details className="group" open={!next}>
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-1 font-semibold [&::-webkit-details-marker]:hidden">
            Past trips
            <span className="font-normal text-muted-foreground">
              {past.length}
            </span>
            <ChevronDown
              className="size-4 text-muted-foreground transition-transform group-open:rotate-180"
              aria-hidden
            />
          </summary>
          <TripRows spaceKey={spaceKey} trips={past} />
        </details>
      )}
    </div>
  );
}
