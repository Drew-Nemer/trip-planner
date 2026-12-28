"use client";

import { ChevronRight, History } from "lucide-react";
import { Empty } from "@/components/empty";
import { useToday } from "@/components/use-today";
import { OpenTrip } from "@/features/navigation/last-view";
import { formatDateRange } from "@/lib/dates";
import { pastTrips } from "./details";

export type TripRow = {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  places: string[];
  packed: number;
  toPack: number;
};

/**
 * The trips that are over, to look back at what was planned and packed.
 * Which trips are over depends on today's date where the phone is, so the
 * list is drawn once the page is on the phone.
 */
export function PastTrips({
  spaceKey,
  trips,
}: {
  spaceKey: string;
  trips: TripRow[];
}) {
  const today = useToday();
  if (!today) return <div className="min-h-24" aria-hidden />;
  const past = pastTrips(trips, today);

  if (past.length === 0) {
    return (
      <Empty icon={History} title="No past trips yet">
        A trip moves here the day after it ends, with its plans and its packing
        list kept as they were.
      </Empty>
    );
  }
  return (
    <ul className="mt-2 divide-y divide-border">
      {past.map((trip) => (
        <li key={trip.id}>
          <OpenTrip
            spaceKey={spaceKey}
            tripId={trip.id}
            className="flex min-h-14 items-center gap-3 py-2.5 hover:text-foreground"
          >
            <span className="min-w-0 flex-1">
              <span className="as-typed block truncate font-semibold">
                {trip.name}
              </span>
              <span className="block truncate text-[15px] text-muted-foreground">
                {[
                  formatDateRange(trip.start_date, trip.end_date),
                  trip.places.join(" → "),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            {trip.toPack > 0 && (
              <span className="shrink-0 text-[13px] text-muted-foreground">
                {trip.packed} of {trip.toPack} packed
              </span>
            )}
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </OpenTrip>
        </li>
      ))}
    </ul>
  );
}
