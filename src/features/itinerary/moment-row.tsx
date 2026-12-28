import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import type { Activity, TravelMode } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { deleteActivity, moveActivity, saveActivity } from "./actions";
import { ActivityForm } from "./activity-form";
import { planKind } from "./kinds";
import { MovePlan } from "./move-plan";

/**
 * True when a plan has nothing to show but its name and its time, so one
 * line holds all of it.
 */
export function fitsOneLine(activity: Activity): boolean {
  return !(
    activity.location ||
    activity.notes ||
    activity.confirmation ||
    activity.entry ||
    activity.url ||
    activity.phone ||
    activity.travel_mode
  );
}

/**
 * A point in the day, such as getting up: one line with its time, where a
 * plan that lasts gets a block. Tapping it opens the same form.
 */
export function MomentRow({
  activity,
  spaceKey,
  tripId,
  tripMode,
  moveTo,
}: {
  activity: Activity;
  spaceKey: string;
  tripId: string;
  tripMode?: TravelMode;
  /** The days this can be moved to. Without them it stays put. */
  moveTo?: string[];
}) {
  const { icon: Icon, tint, label } = planKind(activity);
  const skipped = activity.status === "skipped";
  return (
    <div
      className={`flex items-center gap-1 border-l-2 border-line pl-3 ${skipped ? "opacity-60" : ""}`}
    >
      <Sheet
        title="Edit plan"
        triggerClassName="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
        trigger={
          <>
            <span
              className={`grid size-7 shrink-0 place-items-center rounded-lg ${tint}`}
            >
              <Icon className="size-4" aria-label={label} />
            </span>
            <span
              className={`as-typed min-w-0 flex-1 font-medium leading-snug break-words ${skipped ? "line-through" : ""}`}
            >
              {activity.title}
            </span>
            <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
              {skipped
                ? "Skipped"
                : activity.start_time
                  ? formatTime(activity.start_time)
                  : "Any time"}
            </span>
          </>
        }
      >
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
      </Sheet>
      {moveTo && moveTo.length > 1 && (
        <MovePlan
          title={activity.title}
          day={activity.day}
          days={moveTo}
          onMove={moveActivity.bind(null, spaceKey, activity.id)}
        />
      )}
    </div>
  );
}
