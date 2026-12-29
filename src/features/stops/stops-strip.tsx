import { ChevronRight, MapPin, Plus } from "lucide-react";
import { RemoveButton } from "@/components/remove-button";
import { Sheet } from "@/components/sheet";
import type { Stop, Trip } from "@/lib/database.types";
import { formatDays } from "@/lib/dates";
import { addStop, deleteStop, restoreStop, updateStop } from "./actions";
import type { Leg } from "./route";
import { StopForm } from "./stop-form";

/** A line in the trip's settings that opens or changes one thing. */
export const SETTING_ROW =
  "relative flex min-h-13 w-full cursor-pointer items-center gap-3 text-left font-semibold";

/** The trip's stops in order. Tap one to change it, or add the next. */
export function StopsStrip({
  trip,
  stops,
  legs,
  spaceKey,
}: {
  trip: Trip;
  stops: Stop[];
  legs: Leg[];
  spaceKey: string;
}) {
  return (
    <ul
      aria-label="Stops"
      className="[&>li+li]:border-t [&>li+li]:border-border"
    >
      {stops.map((stop) => {
        const leg = legs.find((candidate) => candidate.stop.id === stop.id);
        return (
          <li key={stop.id}>
            <Sheet
              title="Edit stop"
              triggerClassName={SETTING_ROW}
              trigger={
                <>
                  <MapPin className="size-5 shrink-0" aria-hidden />
                  <span className="as-typed min-w-0 flex-1 truncate">
                    {stop.place}
                  </span>
                  {stops.length > 1 && leg && (
                    <span className="shrink-0 text-sm font-medium text-muted-foreground">
                      {formatDays(leg.from, leg.to)}
                    </span>
                  )}
                  <ChevronRight
                    className="size-4 shrink-0 text-muted-foreground"
                    aria-hidden
                  />
                </>
              }
            >
              <StopForm
                spaceKey={spaceKey}
                tripId={trip.id}
                action={updateStop.bind(null, spaceKey, stop.id)}
                stop={stop}
                submitLabel="Save"
                footer={
                  <RemoveButton
                    remove={deleteStop.bind(null, spaceKey, stop.id)}
                    restore={restoreStop.bind(null, spaceKey)}
                    gone={`${stop.place} removed`}
                  >
                    Remove stop
                  </RemoveButton>
                }
              />
            </Sheet>
          </li>
        );
      })}
      <li>
        <Sheet
          title={stops.length === 0 ? "Where to?" : "Add a stop"}
          triggerClassName={SETTING_ROW}
          trigger={
            <>
              <Plus className="size-5 shrink-0" aria-hidden />
              {stops.length === 0 ? "Add where you’re going" : "Add a stop"}
            </>
          }
        >
          <StopForm
            spaceKey={spaceKey}
            tripId={trip.id}
            action={addStop.bind(null, spaceKey, trip.id)}
            arriveOn={stops.length === 0 ? trip.start_date : undefined}
            submitLabel="Add"
          />
        </Sheet>
      </li>
    </ul>
  );
}
