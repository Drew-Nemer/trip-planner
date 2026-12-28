import {
  ExternalLink,
  Hash,
  MapPin,
  Navigation,
  Phone,
  Shirt,
} from "lucide-react";
import Link from "next/link";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import type { Activity } from "@/lib/database.types";
import { formatShortDay, formatTime } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { deleteActivity, saveActivity, setActivityStatus } from "./actions";
import { ActivityForm } from "./activity-form";
import { ACTIVITY_CATEGORIES } from "./categories";

function mapLink(location: string): string {
  return `https://maps.apple.com/?q=${encodeURIComponent(location)}`;
}

function directionsLink(from: string, to: string): string {
  const query = new URLSearchParams({ saddr: from, daddr: to });
  return `https://maps.apple.com/?${query}`;
}

function timeLabel(activity: Activity): string | null {
  if (!activity.start_time) return null;
  const start = formatTime(activity.start_time);
  return activity.end_time
    ? `${start} – ${formatTime(activity.end_time)}`
    : start;
}

const LINK =
  "inline-flex min-h-9 items-center gap-1.5 rounded-full bg-paper px-3 text-sm text-pine-deep hover:bg-mist";

/** One plan on a day. Tapping it opens the full form. */
export function ActivityCard({
  activity,
  spaceKey,
  tripId,
  outfits = [],
  comingFrom,
  temperature,
}: {
  activity: Activity;
  spaceKey: string;
  tripId: string;
  /** Outfits planned for this. */
  outfits?: { id: string; name: string }[];
  /** Where the day's previous plan is, for a directions link. */
  comingFrom?: string | null;
  /** The forecast temperature when this starts, in whole degrees. */
  temperature?: number;
}) {
  const { icon: Icon, tint, label } = ACTIVITY_CATEGORIES[activity.category];
  const maybe = activity.status === "idea";
  const skipped = activity.status === "skipped";
  const time = timeLabel(activity);
  const stay =
    activity.category === "lodging" && activity.end_day
      ? `Until ${formatShortDay(activity.end_day)}`
      : null;
  const hasLinks = Boolean(
    activity.location ||
      activity.url ||
      activity.phone ||
      activity.confirmation ||
      outfits.length > 0,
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
              <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted">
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
              {activity.notes && (
                <span className="mt-1 line-clamp-2 block text-sm text-muted">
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
          {activity.location && (
            <a
              href={mapLink(activity.location)}
              target="_blank"
              rel="noreferrer"
              className={LINK}
            >
              <MapPin className="size-4 shrink-0" />
              <span className="max-w-48 truncate">{activity.location}</span>
            </a>
          )}
          {activity.location &&
            comingFrom &&
            comingFrom !== activity.location && (
              <a
                href={directionsLink(comingFrom, activity.location)}
                target="_blank"
                rel="noreferrer"
                className={LINK}
              >
                <Navigation className="size-4 shrink-0" /> Directions
              </a>
            )}
          {activity.confirmation && (
            <span className={`${LINK} select-all font-mono`}>
              <Hash className="size-4 shrink-0" />
              {activity.confirmation}
            </span>
          )}
          {activity.url && (
            <a
              href={activity.url}
              target="_blank"
              rel="noreferrer"
              className={LINK}
            >
              <ExternalLink className="size-4" /> Website
            </a>
          )}
          {activity.phone && (
            <a href={`tel:${activity.phone}`} className={LINK}>
              <Phone className="size-4" /> Call
            </a>
          )}
          {outfits.map((outfit) => (
            <Link
              key={outfit.id}
              href={`${routes.outfits(spaceKey, tripId)}#outfit-${outfit.id}`}
              className={LINK}
            >
              <Shirt className="size-4 shrink-0" />
              <span className="max-w-48 truncate">{outfit.name}</span>
            </Link>
          ))}
        </div>
      )}
    </article>
  );
}
