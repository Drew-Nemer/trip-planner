import { Check, Shirt, Ticket } from "lucide-react";
import { PLAN_TINTS } from "@/components/icons";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import type { Activity, Outfit } from "@/lib/database.types";
import { daysBetween, formatShortDay, formatTime } from "@/lib/dates";
import {
  MomentMark,
  PlanMark,
  ROW_COLUMNS,
  ROW_PATH,
  RowTime,
} from "./day-row";
import { stayName } from "./days";
import { JourneyStrip } from "./journey-strip";
import { isMoment, planKind } from "./kinds";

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
 * One plan on a day: what it is at a glance. Tapping it opens the plan in
 * the page's panel, where the rest is. A moment, such as getting up or
 * checking in, is a single line.
 */
export function PlanRow({
  activity,
  temperature,
  worn = [],
}: {
  activity: Activity;
  /** The forecast temperature when this starts, in whole degrees. */
  temperature?: number;
  /** The outfits picked for it. */
  worn?: Outfit[];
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
    <OpenPlan
      id={activity.id}
      className={`press block w-full cursor-pointer text-left ${ROW_PATH} ${skipped ? "opacity-60" : ""}`}
    >
      {/* The guide points at the plan itself: Move is inside it. */}
      <span className={ROW_COLUMNS} data-tour="plan-move">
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
    </OpenPlan>
  );
}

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
          className={`tag as-typed max-w-full ${activity.entry_ready ? "[--tint:var(--success)]" : "[--tint:var(--destructive)]"}`}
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
        <span key={outfit.id} className={`tag as-typed max-w-full`}>
          <Shirt className="size-3 shrink-0" aria-hidden />
          <span className="truncate">{outfit.name}</span>
        </span>
      ))}
    </span>
  );
}
