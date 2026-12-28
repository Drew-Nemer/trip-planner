import { MapPin, Plus } from "lucide-react";
import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import type { Stop, Trip } from "@/lib/database.types";
import { formatDays } from "@/lib/dates";
import { addStop, deleteStop, updateStop } from "./actions";
import type { Leg } from "./route";
import { StopForm } from "./stop-form";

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
    <ul aria-label="Stops" className="flex flex-wrap gap-2">
      {stops.map((stop) => {
        const leg = legs.find((candidate) => candidate.stop.id === stop.id);
        return (
          <li key={stop.id}>
            <Sheet
              title="Edit stop"
              triggerClassName="chip min-h-11 cursor-pointer hover:border-pine/40"
              trigger={
                <>
                  <MapPin className="size-4 text-pine" />
                  {stop.place}
                  {stops.length > 1 && leg && (
                    <span className="text-muted-foreground">
                      {formatDays(leg.from, leg.to)}
                    </span>
                  )}
                </>
              }
            >
              <StopForm
                action={updateStop.bind(null, spaceKey, stop.id)}
                stop={stop}
                submitLabel="Save"
                footer={
                  <ConfirmButton
                    action={deleteStop.bind(null, spaceKey, stop.id)}
                    confirmLabel="Tap again to remove"
                  >
                    Remove stop
                  </ConfirmButton>
                }
              />
            </Sheet>
          </li>
        );
      })}
      <li>
        <Sheet
          title={stops.length === 0 ? "Where to?" : "Add a stop"}
          triggerClassName="chip min-h-11 cursor-pointer border-dashed text-muted-foreground hover:border-pine/40"
          trigger={
            <>
              <Plus className="size-4" />
              {stops.length === 0 ? "Add where you’re going" : "Add a stop"}
            </>
          }
        >
          <StopForm
            action={addStop.bind(null, spaceKey, trip.id)}
            arriveOn={stops.length === 0 ? trip.start_date : undefined}
            submitLabel="Add"
          />
        </Sheet>
      </li>
    </ul>
  );
}
