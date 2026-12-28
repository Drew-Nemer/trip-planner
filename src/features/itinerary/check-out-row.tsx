import { DoorOpen } from "lucide-react";
import Link from "next/link";
import { Sheet } from "@/components/sheet";
import type { Activity, TravelMode } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { saveActivity } from "./actions";
import { ActivityForm } from "./activity-form";
import { stayName } from "./days";

/**
 * The line a stay puts on its last day. It is the stay itself seen from the
 * other end, so tapping it opens the stay, where the check-out time lives.
 */
export function CheckOutRow({
  stay,
  spaceKey,
  tripId,
  tripMode,
}: {
  stay: Activity;
  spaceKey: string;
  tripId: string;
  tripMode?: TravelMode;
}) {
  return (
    <div className="flex items-center gap-1 border-l-2 border-line pl-3">
      <Sheet
        title="Edit stay"
        triggerClassName="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
        trigger={
          <>
            <DoorOpen
              className="size-5 shrink-0 text-muted-foreground"
              aria-hidden
            />
            <span className="min-w-0">
              <span className="as-typed block font-medium leading-snug">
                Check out of {stayName(stay.title)}
              </span>
              <span className="block text-sm text-muted-foreground">
                {stay.end_time
                  ? `By ${formatTime(stay.end_time)}`
                  : "Add the check-out time"}
              </span>
            </span>
          </>
        }
      >
        <ActivityForm
          action={saveActivity.bind(null, spaceKey, tripId, stay.id)}
          activity={stay}
          tripMode={tripMode}
        />
      </Sheet>
      <Link href={routes.packing(spaceKey, tripId)} className="plan-link">
        Pack up
      </Link>
    </div>
  );
}
