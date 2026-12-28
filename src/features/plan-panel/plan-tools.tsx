"use client";

import {
  CalendarArrowUp,
  Check,
  Ellipsis,
  ExternalLink,
  Lightbulb,
  type LucideIcon,
  Map as MapIcon,
  MapPin,
  Navigation,
  Pencil,
  Phone,
  StickyNote,
  Ticket,
  Trash2,
} from "lucide-react";
import { type ReactNode, useId, useState, useTransition } from "react";
import { ActionButton } from "@/components/action-button";
import { CopyButton } from "@/components/copy-button";
import { Field } from "@/components/field";
import { saved } from "@/components/save-failed";
import {
  type RemovedPlan,
  removePlan,
  restorePlan,
  savePlanText,
  setActivityStatus,
  setEntryReady,
} from "@/features/itinerary/actions";
import { EntryTag } from "@/features/itinerary/entry-tag";
import { directionsLink, mapLink } from "@/features/itinerary/maps";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { TRAVEL_MODES } from "@/features/travel/modes";
import { formatDrive } from "@/features/travel/timing";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import type { OpenablePlan, PanelView, TripFacts } from "./types";

const TOOLS = {
  map: { icon: MapIcon, label: "Map" },
  booking: { icon: Ticket, label: "Booking" },
  note: { icon: StickyNote, label: "Note" },
  more: { icon: Ellipsis, label: "More" },
} satisfies Record<string, { icon: LucideIcon; label: string }>;
type Tool = keyof typeof TOOLS;

/**
 * The four buttons at the foot of an opened plan. Each unfolds its part
 * under the row, one at a time, and folds it again.
 */
export function PlanTools({
  plan,
  trip,
  onView,
  onClose,
}: {
  plan: OpenablePlan;
  trip: TripFacts;
  onView: (view: PanelView) => void;
  onClose: () => void;
}) {
  const [open, setOpen] = useState<Tool | null>(null);
  const part = useId();
  return (
    <div>
      <div className="grid grid-cols-4 gap-2">
        {(Object.keys(TOOLS) as Tool[]).map((tool) => {
          const { icon: Icon, label } = TOOLS[tool];
          const on = open === tool;
          return (
            <button
              key={tool}
              type="button"
              aria-expanded={on}
              aria-controls={on ? part : undefined}
              className={`press flex h-[3.25rem] cursor-pointer flex-col items-center justify-center gap-0.5 rounded-[14px] text-xs font-bold transition-colors ${
                on
                  ? "bg-foreground text-background"
                  : "bg-[#e4edf2]/80 hover:bg-[#d7e4eb]"
              }`}
              onClick={() => setOpen(on ? null : tool)}
            >
              <Icon className="size-5" strokeWidth={1.8} aria-hidden />
              {label}
            </button>
          );
        })}
      </div>
      {open && (
        // Unfolding can happen under the edge of a phone, so it comes along.
        <div
          key={open}
          id={part}
          ref={(node) => node?.scrollIntoView({ block: "nearest" })}
          className="scroll-mb-4 space-y-3 pt-4"
        >
          {open === "map" && <MapPart plan={plan} trip={trip} />}
          {open === "booking" && (
            <BookingPart
              activity={plan.activity}
              spaceKey={trip.spaceKey}
              onEdit={() => onView("edit")}
            />
          )}
          {open === "note" && (
            <TextPart
              activity={plan.activity}
              spaceKey={trip.spaceKey}
              field="notes"
              label="Note"
              placeholder="Window table, ask for the chef’s pasta"
              onSaved={() => setOpen(null)}
            />
          )}
          {open === "more" && (
            <MorePart
              activity={plan.activity}
              trip={trip}
              onView={onView}
              onClose={onClose}
            />
          )}
        </div>
      )}
    </div>
  );
}

const LINK = "plan-link min-h-11 cursor-pointer";

function OutLink({
  href,
  icon: Icon,
  children,
}: {
  href: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  const web = href.startsWith("http");
  return (
    <a
      href={href}
      target={web ? "_blank" : undefined}
      rel="noreferrer"
      className={LINK}
    >
      <Icon className="size-4 shrink-0" aria-hidden /> {children}
    </a>
  );
}

/** Where it is and how to get there, or a place to say so. */
function MapPart({ plan, trip }: { plan: OpenablePlan; trip: TripFacts }) {
  const { activity, findOnMap, comingFrom, timing } = plan;
  const mode = timing?.mode ?? activity.travel_mode ?? trip.tripMode;
  const way = TRAVEL_MODES[mode];
  // Looked up by name and not found, which only an address can fix. It only
  // matters for a plan the app would otherwise have estimated a drive to.
  const unpinned =
    activity.located_as !== null &&
    activity.lat === null &&
    activity.status !== "skipped" &&
    !timing &&
    way.byRoad;
  return (
    <>
      {/* The whole address, which the top of the panel only names. */}
      {activity.location && (
        <p className="as-typed text-sm font-semibold break-words select-text">
          {activity.location}
        </p>
      )}
      {timing && (
        <p className="as-typed flex items-start gap-1.5 text-sm text-muted-foreground">
          <way.icon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span className="inline-block first-letter:uppercase">
            {formatDrive(timing.travelMinutes)} {way.by} from {timing.from}
            {timing.leaveBy && `, leave by ${formatTime(timing.leaveBy)}`}
          </span>
        </p>
      )}
      {findOnMap && (
        <div className="flex flex-wrap gap-2">
          <OutLink href={mapLink(findOnMap)} icon={MapPin}>
            Open the map
          </OutLink>
          {comingFrom && comingFrom !== findOnMap && (
            <OutLink
              href={directionsLink(comingFrom, findOnMap)}
              icon={Navigation}
            >
              Directions
            </OutLink>
          )}
        </div>
      )}
      {unpinned && (
        <p className="text-sm text-muted-foreground">
          {activity.location
            ? "Address not found on the map, so there is no travel time. You can type one in under More, Edit."
            : "Not found on the map by name. Add the address for a travel time."}
        </p>
      )}
      {(!activity.location || unpinned) && (
        <TextPart
          activity={activity}
          spaceKey={trip.spaceKey}
          field="location"
          label="Address or place"
          placeholder="Street and town, or the name"
        />
      )}
    </>
  );
}

/** Whether it is booked, what is needed to get in, and who to call. */
function BookingPart({
  activity,
  spaceKey,
  onEdit,
}: {
  activity: Activity;
  spaceKey: string;
  onEdit: () => void;
}) {
  const booked = activity.status === "booked";
  const known =
    activity.entry || activity.confirmation || activity.url || activity.phone;
  return (
    <div className="flex flex-wrap gap-2">
      <ActionButton
        action={() =>
          setActivityStatus(
            spaceKey,
            activity.id,
            booked ? "planned" : "booked",
          )
        }
        className={`${LINK} ${booked ? "text-success" : ""}`}
      >
        {booked ? (
          <>
            <Check className="size-4" aria-hidden /> Booked
          </>
        ) : (
          "Mark as booked"
        )}
      </ActionButton>
      {activity.entry && (
        <EntryTag
          entry={activity.entry}
          ready={activity.entry_ready}
          onChange={(ready) => setEntryReady(spaceKey, activity.id, ready)}
        />
      )}
      {activity.confirmation && (
        <span className="inline-flex">
          <span className="sr-only">Confirmation code, tap to copy:</span>
          <CopyButton
            text={activity.confirmation}
            label={activity.confirmation}
            className={`as-typed font-mono ${LINK}`}
          />
        </span>
      )}
      {activity.url && (
        <OutLink href={activity.url} icon={ExternalLink}>
          Website
        </OutLink>
      )}
      {activity.phone && (
        <OutLink href={`tel:${activity.phone}`} icon={Phone}>
          Call
        </OutLink>
      )}
      {!known && (
        <button type="button" className={LINK} onClick={onEdit}>
          <Pencil className="size-4" aria-hidden /> Add a code, ticket or link
        </button>
      )}
    </div>
  );
}

/** One line of the plan, typed and saved on its own. */
function TextPart({
  activity,
  spaceKey,
  field,
  label,
  placeholder,
  onSaved,
}: {
  activity: Activity;
  spaceKey: string;
  field: "notes" | "location";
  label: string;
  placeholder: string;
  onSaved?: () => void;
}) {
  const [pending, startTransition] = useTransition();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const typed = String(new FormData(event.currentTarget).get("typed"));
        startTransition(async () => {
          const done = await saved(() =>
            savePlanText(spaceKey, activity.id, field, typed),
          );
          if (done) onSaved?.();
        });
      }}
    >
      <Field label={label}>
        {field === "notes" ? (
          <textarea
            name="typed"
            rows={3}
            maxLength={2000}
            defaultValue={activity.notes ?? ""}
            placeholder={placeholder}
          />
        ) : (
          <input
            name="typed"
            maxLength={300}
            defaultValue={activity.location ?? ""}
            placeholder={placeholder}
          />
        )}
      </Field>
      <button
        type="submit"
        disabled={pending}
        className="btn btn-primary mt-2 min-h-11"
      >
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

/** Changing it, moving it, choosing between maybes, and deleting it. */
function MorePart({
  activity,
  trip,
  onView,
  onClose,
}: {
  activity: Activity;
  trip: TripFacts;
  onView: (view: PanelView) => void;
  onClose: () => void;
}) {
  const run = usePlanRun();
  const { spaceKey } = trip;
  const maybe = activity.status === "idea";
  return (
    <div className="flex flex-wrap gap-2">
      <button type="button" className={LINK} onClick={() => onView("edit")}>
        <Pencil className="size-4" aria-hidden /> Edit
      </button>
      {trip.days.length > 1 && (
        <button type="button" className={LINK} onClick={() => onView("move")}>
          <CalendarArrowUp className="size-4" aria-hidden /> Move
        </button>
      )}
      <ActionButton
        action={() =>
          setActivityStatus(spaceKey, activity.id, maybe ? "planned" : "idea")
        }
        className={LINK}
      >
        {maybe ? (
          <Check className="size-4" aria-hidden />
        ) : (
          <Lightbulb className="size-4" aria-hidden />
        )}
        {maybe ? "Pick this" : "Make it a maybe"}
      </ActionButton>
      <button
        type="button"
        className={`${LINK} text-destructive`}
        onClick={() => {
          onClose();
          let removed: RemovedPlan | undefined;
          run(
            `Deleted ${activity.title}`,
            async () => {
              removed = await removePlan(spaceKey, activity.id);
            },
            async () => {
              if (removed) await restorePlan(spaceKey, removed);
            },
          );
        }}
      >
        <Trash2 className="size-4" aria-hidden /> Delete
      </button>
    </div>
  );
}
