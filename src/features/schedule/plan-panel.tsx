import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import { deleteActivity, saveActivity } from "@/features/itinerary/actions";
import { ActivityForm } from "@/features/itinerary/activity-form";
import { planKind } from "@/features/itinerary/kinds";
import type {
  Activity,
  Outfit,
  Person,
  TravelMode,
} from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";
import { OutfitPicker } from "./outfit-picker";

/** "Sat, Jan 2 · 7 PM to 9 PM", with whichever parts are known. */
function whenLine(activity: Activity): string {
  const times = [activity.start_time, activity.end_time]
    .filter((time): time is string => Boolean(time))
    .map(formatTime);
  const stay = activity.category === "lodging" && activity.end_day;
  return [
    formatShortDay(activity.day),
    stay && activity.start_time
      ? `Check-in ${formatTime(activity.start_time)}`
      : times.join(" to "),
    stay && `Check-out ${formatShortDay(stay)}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/**
 * A plan on the calendar. Tapping it opens the plan in a panel: when and
 * where, what is worn for it, and the full form one step further in for
 * anything that needs changing.
 */
export function PlanPanel({
  activity,
  outfits,
  worn,
  people,
  spaceKey,
  tripId,
  tripMode,
  className,
  children,
}: {
  activity: Activity;
  /** Every outfit on the trip. */
  outfits: Outfit[];
  /** The ids of the outfits worn for this plan. */
  worn: Set<string>;
  people: Person[];
  spaceKey: string;
  tripId: string;
  tripMode: TravelMode;
  /** For the block that is tapped. */
  className: string;
  /** What the block shows. */
  children: ReactNode;
}) {
  const dressedFor = planKind(activity).outfit !== "never" || worn.size > 0;
  return (
    <Sheet
      title={activity.title}
      triggerLabel={`${activity.title}. Open this plan.`}
      triggerClassName={className}
      trigger={children}
    >
      <div className="space-y-5">
        <p className="as-typed -mt-2 text-sm text-muted-foreground">
          {[whenLine(activity), activity.location].filter(Boolean).join(" · ")}
        </p>
        {dressedFor && (
          <section>
            <h3 className="eyebrow mb-2">What to wear</h3>
            <OutfitPicker
              activity={activity}
              outfits={outfits}
              worn={worn}
              people={people}
              spaceKey={spaceKey}
            />
          </section>
        )}
        <details className="group border-t border-line pt-1">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between text-sm font-semibold [&::-webkit-details-marker]:hidden">
            Change the time, place or details
            <span
              aria-hidden
              className="text-muted-foreground transition-transform group-open:rotate-45"
            >
              +
            </span>
          </summary>
          <div className="pt-2">
            <ActivityForm
              action={saveActivity.bind(null, spaceKey, tripId, activity.id)}
              activity={activity}
              tripMode={tripMode}
              footer={
                <ConfirmButton
                  action={deleteActivity.bind(null, spaceKey, activity.id)}
                  confirmLabel="Tap again to delete"
                >
                  Delete
                </ConfirmButton>
              }
            />
          </div>
        </details>
      </div>
    </Sheet>
  );
}
