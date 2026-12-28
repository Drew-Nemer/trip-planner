import {
  Check,
  ExternalLink,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  Shirt,
  Ticket,
} from "lucide-react";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { CopyButton } from "@/components/copy-button";
import { PLAN_TINTS } from "@/components/icons";
import { ExpandRow } from "@/components/kit/motion";
import { Sheet } from "@/components/sheet";
import { TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive, type PlanTiming } from "@/features/travel/timing";
import type { Activity, Outfit, TravelMode } from "@/lib/database.types";
import { daysBetween, formatShortDay, formatTime } from "@/lib/dates";
import {
  deleteActivity,
  moveActivity,
  saveActivity,
  setActivityStatus,
  setEntryReady,
} from "./actions";
import { ActivityForm } from "./activity-form";
import {
  MomentMark,
  PlanMark,
  ROW_COLUMNS,
  ROW_INDENT,
  ROW_PATH,
  RowTime,
} from "./day-row";
import { stayName } from "./days";
import { EntryTag } from "./entry-tag";
import { JourneyStrip } from "./journey-strip";
import { isMoment, planKind } from "./kinds";
import { directionsLink, mapLink } from "./maps";
import { MovePlan } from "./move-plan";

/** The part of an address worth a glance: "Doc Ponds", not its whole street. */
const placeName = (location: string) => location.split(",")[0].trim();

/** What a stay says under its name: how long it is, and when it ends. */
function stayDetail(stay: Activity): string | null {
  if (!stay.end_day) return null;
  const nights = daysBetween(stay.day, stay.end_day);
  return [
    nights > 0 && `${nights} ${nights === 1 ? "night" : "nights"}`,
    `check-out ${formatShortDay(stay.end_day)}`,
    stay.end_time && formatTime(stay.end_time),
  ]
    .filter(Boolean)
    .join(", ");
}

/**
 * One plan on a day. The row shows what it is at a glance; tapping it opens
 * the rest in place: the address, the code, the links, and the ways to
 * change it. A moment, such as getting up or checking in, is a single line.
 */
export function PlanRow({
  activity,
  spaceKey,
  tripId,
  findOnMap,
  comingFrom,
  temperature,
  timing,
  sayJourney = false,
  tripMode = "drive",
  moveTo,
  tripEnd,
  worn = [],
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
  /** Says the journey in the details, for when no line above the row does. */
  sayJourney?: boolean;
  /** How the travellers usually get around on this trip. */
  tripMode?: TravelMode;
  /** The days this plan can be moved to. */
  moveTo: string[];
  /** The trip's last day, so moving a stay past it can be said. */
  tripEnd?: string;
  /** The outfits picked for it. */
  worn?: Outfit[];
  /** The outfit links and picker, for the details. */
  children?: ReactNode;
}) {
  const { icon, label } = planKind(activity);
  const tint = PLAN_TINTS[activity.category];
  const maybe = activity.status === "idea";
  const skipped = activity.status === "skipped";
  const isStay = activity.category === "lodging";
  const moment = isMoment(activity) && !maybe;
  // A leg with both of its times is drawn like a ticket.
  const asTicket =
    activity.category === "travel" &&
    activity.start_time !== null &&
    activity.end_time !== null;
  const place = activity.location && placeName(activity.location);
  const detail = [
    activity.status === "done" && "Done",
    skipped && "Skipped",
    isStay && stayDetail(activity),
    !isStay &&
      !asTicket &&
      activity.end_time &&
      `until ${formatTime(activity.end_time)}`,
    !asTicket &&
      !isStay &&
      place &&
      !activity.title.toLowerCase().includes(place.toLowerCase()) &&
      place,
    !moment && !asTicket && temperature !== undefined && `${temperature}°`,
  ].filter(Boolean);
  const tags = (
    <Tags
      activity={activity}
      worn={worn}
      className={asTicket ? "" : "mt-1.5"}
    />
  );
  const title = isStay
    ? `Check in · ${stayName(activity.title)}`
    : activity.title;

  return (
    <ExpandRow
      id={activity.id}
      // The arrow sits level with the name, however tall the row is.
      className={`${ROW_PATH} [&>div>button]:items-start [&>div>button>svg]:mt-2.5 ${skipped ? "opacity-60" : ""}`}
      summary={
        // The guide points at the plan itself: Move is inside it.
        <span
          className={ROW_COLUMNS}
          data-tour={moveTo.length > 1 ? "plan-move" : undefined}
        >
          <span className="pt-1">
            <RowTime at={activity.start_time} quiet={moment} />
          </span>
          <span className="relative flex items-start justify-center pt-1">
            {moment ? (
              <MomentMark icon={icon} label={label} tint={`icon-ink ${tint}`} />
            ) : (
              <PlanMark icon={icon} label={label} tint={tint} maybe={maybe} />
            )}
          </span>
          <span
            className={`block min-w-0 ${moment ? "pt-2 pb-3" : "pt-1.5 pb-4"}`}
          >
            <span
              className={`as-typed block font-semibold leading-snug break-words ${moment ? "text-sm" : ""} ${skipped ? "line-through" : ""}`}
            >
              {title}
            </span>
            {detail.length > 0 && (
              <span className="as-typed mt-0.5 block text-sm leading-snug break-words text-muted-foreground">
                {detail.join(" · ")}
              </span>
            )}
            {asTicket ? (
              <JourneyStrip activity={activity}>{tags}</JourneyStrip>
            ) : (
              tags
            )}
          </span>
        </span>
      }
    >
      <div className={`${ROW_INDENT} space-y-3 pb-5`}>
        {activity.notes && (
          <p className="as-typed text-sm whitespace-pre-line break-words text-muted-foreground">
            {activity.notes}
          </p>
        )}
        <Journey
          activity={activity}
          timing={sayJourney ? timing : undefined}
          known={timing !== undefined}
          mode={timing?.mode ?? activity.travel_mode ?? tripMode}
        />
        <div className="flex flex-wrap gap-2">
          {maybe && (
            <ActionButton
              action={setActivityStatus.bind(
                null,
                spaceKey,
                activity.id,
                "planned",
              )}
              className="inline-flex min-h-11 cursor-pointer items-center rounded-full bg-pine px-4 text-sm font-medium text-white hover:bg-pine-deep disabled:opacity-60"
            >
              Pick this
            </ActionButton>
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
        <div className="flex flex-wrap gap-2">
          <Sheet
            title={isStay ? "Edit stay" : "Edit plan"}
            triggerClassName="plan-link min-h-11 cursor-pointer"
            trigger={
              <>
                <Pencil className="size-4 shrink-0" aria-hidden /> Edit
                <span className="sr-only">{activity.title}</span>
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
          {moveTo.length > 1 && (
            <MovePlan
              title={activity.title}
              day={activity.day}
              days={moveTo}
              endDay={isStay ? activity.end_day : null}
              tripEnd={tripEnd}
              onMove={moveActivity.bind(null, spaceKey, activity.id)}
            />
          )}
        </div>
      </div>
    </ExpandRow>
  );
}

/** Steps aside while the row is open, where the details say the same. */
const IN_DETAILS = "[[data-open]_&]:hidden";

/**
 * What stands out about a plan without opening it. Teal means it is settled,
 * red means there is still something to do.
 */
function Tags({
  activity,
  worn,
  className,
}: {
  activity: Activity;
  worn: Outfit[];
  className: string;
}) {
  const booked = activity.status === "booked";
  if (!booked && !activity.entry && worn.length === 0) return null;
  return (
    <span className={`flex flex-wrap gap-1.5 ${className}`}>
      {booked && (
        <span className="tag [--tint:var(--success)]">
          <Check className="size-3" aria-hidden /> Booked
        </span>
      )}
      {activity.entry && (
        <span
          className={`tag as-typed max-w-full ${IN_DETAILS} ${activity.entry_ready ? "[--tint:var(--success)]" : "[--tint:var(--destructive)]"}`}
        >
          {activity.entry_ready ? (
            <Check className="size-3 shrink-0" aria-hidden />
          ) : (
            <Ticket className="size-3 shrink-0" aria-hidden />
          )}
          <span className="truncate">{activity.entry}</span>
          <span className="shrink-0 font-normal">
            {activity.entry_ready ? "in hand" : "to get"}
          </span>
        </span>
      )}
      {worn.map((outfit) => (
        <span
          key={outfit.id}
          className={`tag as-typed max-w-full ${IN_DETAILS}`}
        >
          <Shirt className="size-3 shrink-0" aria-hidden />
          <span className="truncate">{outfit.name}</span>
        </span>
      ))}
    </span>
  );
}

/** How a plan is reached, or why the app cannot say how long that takes. */
function Journey({
  activity,
  timing,
  known,
  mode,
}: {
  activity: Activity;
  timing?: PlanTiming;
  known: boolean;
  mode: TravelMode;
}) {
  const way = TRAVEL_MODES[mode];
  // Looked up by name and not found, which only an address can fix. It only
  // matters for a plan the app would otherwise have estimated a drive to.
  const unpinned =
    activity.located_as !== null &&
    activity.lat === null &&
    activity.status !== "skipped" &&
    !known &&
    way.byRoad;
  const words = timing
    ? [
        `${formatDrive(timing.travelMinutes)} ${way.by} from ${timing.from}`,
        timing.leaveBy && `leave by ${formatTime(timing.leaveBy)}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : !known && activity.travel_mode
      ? // Chosen, with nothing yet to work a time out from.
        way.by === "drive"
        ? "by car"
        : way.by
      : null;
  if (!words && !unpinned) return null;
  return (
    <p className="as-typed text-sm text-muted-foreground">
      {words && (
        <span className="flex items-center gap-1.5">
          <way.icon className="size-4 shrink-0" aria-hidden />
          <span className="inline-block first-letter:uppercase">{words}</span>
        </span>
      )}
      {unpinned &&
        (activity.location
          ? "Address not found on the map, so there is no travel time. You can type one in."
          : "Not found on the map by name. Add the address, or type a travel time in.")}
    </p>
  );
}
