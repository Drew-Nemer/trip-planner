import {
  Car,
  ExternalLink,
  Hash,
  MapPin,
  Navigation,
  Phone,
} from "lucide-react";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import { formatDrive, type PlanTiming } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";
import { deleteActivity, saveActivity, setActivityStatus } from "./actions";
import { ActivityForm } from "./activity-form";
import { ACTIVITY_CATEGORIES } from "./categories";
import { directionsLink, mapLink } from "./maps";

/** A stay's two times are check-in and check-out, days apart, not a range. */
const isStay = (activity: Activity) =>
  activity.category === "lodging" && activity.end_day !== null;

function timeLabel(activity: Activity): string | null {
  if (!activity.start_time) return null;
  const start = formatTime(activity.start_time);
  if (isStay(activity)) return `Check-in ${start}`;
  return activity.end_time
    ? `${start} – ${formatTime(activity.end_time)}`
    : start;
}

/** One plan on a day. Tapping it opens the full form. */
export function ActivityCard({
  activity,
  spaceKey,
  tripId,
  findOnMap,
  comingFrom,
  temperature,
  timing,
  children,
}: {
  activity: Activity;
  spaceKey: string;
  tripId: string;
  /** What to search the map for to find this plan, if anything. */
  findOnMap?: string | null;
  /** The same for the day's previous plan, for a directions link. */
  comingFrom?: string | null;
  /** The forecast temperature when this starts, in whole degrees. */
  temperature?: number;
  /** The drive here and when to leave, once known. */
  timing?: PlanTiming;
  /** More links for the row under the plan, such as its outfits. */
  children?: ReactNode;
}) {
  const { icon: Icon, tint, label } = ACTIVITY_CATEGORIES[activity.category];
  const maybe = activity.status === "idea";
  const skipped = activity.status === "skipped";
  // Looked up by name and not found, which only an address can fix.
  const unpinned =
    activity.located_as !== null && activity.lat === null && !skipped;
  const time = timeLabel(activity);
  const stay =
    isStay(activity) && activity.end_day
      ? [
          `Check-out ${formatShortDay(activity.end_day)}`,
          activity.end_time && formatTime(activity.end_time),
        ]
          .filter(Boolean)
          .join(", ")
      : null;
  const hasLinks = Boolean(
    findOnMap ||
      activity.url ||
      activity.phone ||
      activity.confirmation ||
      children,
  );

  return (
    <article
      className={`card overflow-hidden ${maybe ? "border-dashed bg-transparent" : ""} ${
        skipped ? "opacity-60" : ""
      }`}
    >
      <Sheet
        title="Edit plan"
        triggerClassName="flex w-full cursor-pointer items-start gap-3 p-4 text-left"
        trigger={
          <>
            <span
              className={`grid size-10 shrink-0 place-items-center rounded-xl ${tint}`}
            >
              <Icon className="size-5" aria-label={label} />
            </span>
            <span className="min-w-0 flex-1">
              <span
                className={`block font-medium leading-snug ${skipped ? "line-through" : ""}`}
              >
                {activity.title}
              </span>
              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                {time && <span>{time}</span>}
                {time && temperature !== undefined && (
                  <span>{temperature}°</span>
                )}
                {stay && <span>{stay}</span>}
                {activity.status === "booked" && (
                  <span className="font-medium text-pine">Booked</span>
                )}
                {activity.status === "done" && <span>Done</span>}
                {skipped && <span>Skipped</span>}
                {!time && !stay && activity.status === "planned" && (
                  <span>Any time</span>
                )}
              </span>
              {timing && !skipped && (
                <span className="mt-1 flex items-start gap-1.5 text-sm text-pine-deep">
                  <Car className="mt-0.5 size-4 shrink-0" aria-hidden />
                  <span>
                    {[
                      `${formatDrive(timing.travelMinutes)} from ${timing.from}`,
                      timing.leaveBy &&
                        `leave by ${formatTime(timing.leaveBy)}`,
                      timing.getReadyBy &&
                        `${timing.changing ? "change outfits" : "get ready"} from ${formatTime(timing.getReadyBy)}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </span>
              )}
              {unpinned && (
                <span className="mt-1 block text-sm text-muted-foreground">
                  {activity.location
                    ? "This address was not found on the map, so there are no drive times."
                    : "Not found on the map by name. Add the address to get drive times."}
                </span>
              )}
              {activity.notes && (
                <span className="mt-1 line-clamp-2 block text-sm text-muted-foreground">
                  {activity.notes}
                </span>
              )}
            </span>
          </>
        }
      >
        <ActivityForm
          action={saveActivity.bind(null, spaceKey, tripId, activity.id)}
          activity={activity}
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

      {(hasLinks || maybe) && (
        <div className="flex flex-wrap gap-2 px-4 pb-4">
          {maybe && (
            <ActionButton
              action={setActivityStatus.bind(
                null,
                spaceKey,
                activity.id,
                "planned",
              )}
              className="inline-flex min-h-9 cursor-pointer items-center rounded-full bg-pine px-3.5 text-sm font-medium text-white hover:bg-pine-deep disabled:opacity-60"
            >
              Pick this
            </ActionButton>
          )}
          {findOnMap && (
            <a
              href={mapLink(findOnMap)}
              target="_blank"
              rel="noreferrer"
              className="plan-link"
            >
              <MapPin className="size-4 shrink-0" />
              <span className="max-w-48 truncate">
                {activity.location ?? "Map"}
              </span>
            </a>
          )}
          {activity.location &&
            findOnMap &&
            comingFrom &&
            comingFrom !== findOnMap && (
              <a
                href={directionsLink(comingFrom, findOnMap)}
                target="_blank"
                rel="noreferrer"
                className="plan-link"
              >
                <Navigation className="size-4 shrink-0" /> Directions
              </a>
            )}
          {activity.confirmation && (
            <span className="plan-link select-all font-mono">
              <Hash className="size-4 shrink-0" />
              {activity.confirmation}
            </span>
          )}
          {activity.url && (
            <a
              href={activity.url}
              target="_blank"
              rel="noreferrer"
              className="plan-link"
            >
              <ExternalLink className="size-4" /> Website
            </a>
          )}
          {activity.phone && (
            <a href={`tel:${activity.phone}`} className="plan-link">
              <Phone className="size-4" /> Call
            </a>
          )}
          {children}
        </div>
      )}
    </article>
  );
}
