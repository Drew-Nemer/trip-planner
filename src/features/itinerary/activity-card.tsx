import { ExternalLink, Lock, MapPin, Navigation, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { CopyButton } from "@/components/copy-button";
import { Sheet } from "@/components/sheet";
import { TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive, type PlanTiming } from "@/features/travel/timing";
import type { Activity, TravelMode } from "@/lib/database.types";
import { daysBetween, formatShortDay, formatTime } from "@/lib/dates";
import {
  deleteActivity,
  moveActivity,
  saveActivity,
  setActivityStatus,
  setEntryReady,
} from "./actions";
import { ActivityForm } from "./activity-form";
import { EntryTag } from "./entry-tag";
import { JourneyStrip } from "./journey-strip";
import { planKind } from "./kinds";
import { directionsLink, mapLink } from "./maps";
import { MovePlan } from "./move-plan";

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

const capitalised = (text: string) => text[0].toUpperCase() + text.slice(1);

/**
 * The line about getting to a plan: "18 min drive from the lodge · leave by
 * 6:35 PM". A time the traveller set reads "leave at", since it is theirs
 * and not worked back from an estimate.
 */
function journeyLine(activity: Activity, timing: PlanTiming): string {
  const theirLeaveTime =
    timing.leaveBy !== null &&
    activity.leave_at?.slice(0, 5) === timing.leaveBy;
  return [
    `${formatDrive(timing.travelMinutes)} ${TRAVEL_MODES[timing.mode].by} from ${timing.from}`,
    timing.leaveBy &&
      `leave ${theirLeaveTime ? "at" : "by"} ${formatTime(timing.leaveBy)}`,
    timing.getReadyBy &&
      `${timing.changing ? "change outfits" : "get ready"} from ${formatTime(timing.getReadyBy)}`,
  ]
    .filter(Boolean)
    .join(" · ");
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
  tripMode = "drive",
  moveTo,
  tripEnd,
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
  /** The journey here and when to leave, once known. */
  timing?: PlanTiming;
  /** How the travellers usually get around on this trip. */
  tripMode?: TravelMode;
  /** The days this plan can be moved to. Without them it stays put. */
  moveTo?: string[];
  /** The trip's last day, so moving a stay past it can be said. */
  tripEnd?: string;
  /** More links for the row under the plan, such as its outfits. */
  children?: ReactNode;
}) {
  const { icon: Icon, tint, label } = planKind(activity);
  const maybe = activity.status === "idea";
  const skipped = activity.status === "skipped";
  const way = TRAVEL_MODES[timing?.mode ?? activity.travel_mode ?? tripMode];
  const WayIcon = way.icon;
  // Looked up by name and not found, which only an address can fix. It only
  // matters for a plan the app would otherwise have estimated a drive to.
  const unpinned =
    activity.located_as !== null &&
    activity.lat === null &&
    !skipped &&
    !timing &&
    way.byRoad;
  // A leg with both of its times is drawn like a ticket instead.
  const asTicket =
    activity.category === "travel" &&
    activity.start_time !== null &&
    activity.end_time !== null;
  const time = asTicket ? null : timeLabel(activity);
  const nights =
    isStay(activity) && activity.end_day
      ? daysBetween(activity.day, activity.end_day)
      : 0;
  const stay =
    isStay(activity) && activity.end_day
      ? [
          `Check-out ${formatShortDay(activity.end_day)}`,
          activity.end_time && formatTime(activity.end_time),
          nights > 1 && `${nights} nights`,
        ]
          .filter(Boolean)
          .join(", ")
      : null;
  const hasLinks = Boolean(
    findOnMap ||
      activity.url ||
      activity.phone ||
      activity.confirmation ||
      activity.entry ||
      children,
  );

  return (
    <article
      className={`card overflow-hidden ${maybe ? "border-dashed bg-transparent" : ""} ${
        skipped ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start">
        <Sheet
          title="Edit plan"
          triggerClassName="flex min-w-0 flex-1 cursor-pointer items-start gap-3 p-4 text-left"
          trigger={
            <>
              <span
                className={`grid size-10 shrink-0 place-items-center rounded-xl ${tint}`}
              >
                <Icon className="size-5" aria-label={label} />
              </span>
              <span className="min-w-0 flex-1">
                <span
                  className={`as-typed block font-medium leading-snug ${skipped ? "line-through" : ""}`}
                >
                  {activity.title}
                </span>
                <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-sm text-muted-foreground">
                  {time && <span>{time}</span>}
                  {(time || asTicket) && temperature !== undefined && (
                    <span>{temperature}°</span>
                  )}
                  {stay && <span>{stay}</span>}
                  {activity.status === "booked" && (
                    <span className="rounded-md bg-success/12 px-1.5 py-px text-xs font-semibold text-success">
                      Booked
                    </span>
                  )}
                  {activity.status === "done" && <span>Done</span>}
                  {skipped && <span>Skipped</span>}
                  {!time &&
                    !stay &&
                    !asTicket &&
                    !timing?.leaveBy &&
                    activity.status === "planned" && <span>Any time</span>}
                </span>
                {asTicket && <JourneyStrip activity={activity} />}
                {timing && !skipped && (
                  <span className="as-typed mt-1 flex items-start gap-1.5 text-sm text-pine-deep">
                    <WayIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>
                      {journeyLine(activity, timing)}
                      {timing.locked && (
                        <Lock
                          className="ml-1 inline size-3 align-baseline opacity-70"
                          aria-label="locked in by you"
                        />
                      )}
                    </span>
                  </span>
                )}
                {!timing && !skipped && activity.travel_mode && (
                  // Chosen, with nothing yet to work a time out from.
                  <span className="as-typed mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                    <WayIcon className="size-4 shrink-0" aria-hidden />
                    {capitalised(way.by === "drive" ? "by car" : way.by)}
                  </span>
                )}
                {unpinned && (
                  <span className="as-typed mt-1 block text-sm text-muted-foreground">
                    {activity.location
                      ? "This address was not found on the map, so there is no travel time. You can type one in."
                      : "Not found on the map by name. Add the address for a travel time, or type one in."}
                  </span>
                )}
                {activity.notes && (
                  <span className="as-typed mt-1 line-clamp-2 block text-sm text-muted-foreground">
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
            endDay={activity.category === "lodging" ? activity.end_day : null}
            tripEnd={tripEnd}
            onMove={moveActivity.bind(null, spaceKey, activity.id)}
          />
        )}
      </div>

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
              className="plan-link min-h-11 max-w-full rounded-2xl py-2"
            >
              <MapPin className="size-4 shrink-0" />
              {/* An address is shown whole: it wraps instead of being cut. */}
              <span className="as-typed min-w-0 break-words">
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
                className="plan-link min-h-11"
              >
                <Navigation className="size-4 shrink-0" /> Directions
              </a>
            )}
          {activity.entry && (
            <EntryTag
              entry={activity.entry}
              ready={activity.entry_ready}
              onChange={setEntryReady.bind(null, spaceKey, activity.id)}
            />
          )}
          {activity.confirmation && (
            <span className="inline-flex">
              <span className="sr-only">Confirmation code, tap to copy:</span>
              <CopyButton
                text={activity.confirmation}
                label={activity.confirmation}
                className="as-typed plan-link min-h-11 cursor-pointer font-mono"
              />
            </span>
          )}
          {activity.url && (
            <a
              href={activity.url}
              target="_blank"
              rel="noreferrer"
              className="plan-link min-h-11"
            >
              <ExternalLink className="size-4" /> Website
            </a>
          )}
          {activity.phone && (
            <a href={`tel:${activity.phone}`} className="plan-link min-h-11">
              <Phone className="size-4" /> Call
            </a>
          )}
          {children}
        </div>
      )}
    </article>
  );
}
