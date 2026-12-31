"use client";

import {
  AlarmClock,
  Camera,
  Check,
  Clock,
  Copy,
  ExternalLink,
  House,
  type LucideIcon,
  MapPin,
  Phone,
  Plus,
  Route,
  Shirt,
  StickyNote,
  Ticket,
  Undo2 as Undo,
  Users,
} from "lucide-react";
import Image from "next/image";
import { type ReactNode, useId, useRef, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { shortClock } from "@/features/day-list/row-style";
import { deleteActivity, removePlan } from "@/features/itinerary/actions";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_CATEGORY_VALUES,
} from "@/features/itinerary/categories";
import { addGetReady } from "@/features/itinerary/change-actions";
import type { PlanChange } from "@/features/itinerary/change-plan";
import { goersIn } from "@/features/itinerary/goers";
import { gotWords } from "@/features/itinerary/in-hand";
import { planKind } from "@/features/itinerary/kinds";
import { partOfDay } from "@/features/itinerary/loose-time";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { PastePhoto } from "@/features/photos/paste-photo";
import { PhotoPicker } from "@/features/photos/photo-picker";
import type { OwnPhoto } from "@/features/photos/use-photo";
import type { KnownPlace } from "@/features/places/known";
import { FillFrom } from "@/features/still-open/fill-from";
import { fillPlan, saysOf } from "@/features/still-open/fill-plan";
import { addWayBack } from "@/features/travel/actions";
import { arrivesAt } from "@/features/travel/arrival";
import {
  modeOf,
  TRAVEL_MODE_VALUES,
  TRAVEL_MODES,
} from "@/features/travel/modes";
import { spareAt } from "@/features/travel/spare";
import { formatDrive, journeyWords } from "@/features/travel/timing";
import { wayBackTitle } from "@/features/travel/way-back-title";
import { afterTap, goesTo, saidGoers } from "@/features/who-goes/who-goes";
import type { Activity, TravelMode } from "@/lib/database.types";
import {
  addDays,
  eachDay,
  formatShortDay,
  formatTime,
  formatWeekday,
} from "@/lib/dates";
import { lookName } from "./look-name";
import { DoneButton, EditRow, Pen, Pick, WideButton } from "./parts";
import { SavedText } from "./saved-text";
import { PlanScene } from "./scene";
import { planObject } from "./track";
import type { OpenablePlan, PanelView, TripFacts } from "./types";
import { useEdits } from "./use-plan-edits";

type Part = {
  plan: OpenablePlan;
  /** The plan as it is with the latest changes. */
  activity: Activity;
  trip: TripFacts;
  onView: (view: PanelView) => void;
};

/** A train, a flight, a ferry: it has a place at each end. */
export const hasTwoPlaces = (activity: Activity) => {
  // On the way back to the hotel there is only the hotel to say.
  if (activity.category !== "travel" || activity.goes_to) return false;
  const mode = modeOf(activity);
  return mode !== null && !TRAVEL_MODES[mode].ownPace;
};

/** Who goes to the opened plan, its looks included. */
export const goersOfPlan = (
  { activity, worn }: OpenablePlan,
  trip: TripFacts,
) =>
  goersIn(
    trip.people,
    trip.looks
      .filter(({ outfit }) => worn.includes(outfit.id))
      .map(({ outfit }) => ({ ...outfit, plans: [activity] })),
  );

function whenWords(activity: Activity): string {
  const { start_time: start, end_time: end, end_day: checkOut } = activity;
  if (activity.category === "lodging" && checkOut) {
    return `${formatShortDay(activity.day)} to ${formatShortDay(checkOut)}`;
  }
  const getsIn = arrivesAt(activity);
  if (getsIn) return `Arrives ${formatTime(getsIn)}`;
  if (!start) return partOfDay(activity) ?? "No time yet";
  if (!end) return formatTime(start);
  const half = (clock: string) => clock.slice(0, 2) < "12";
  // The half of the day once, when both times are in the same one.
  return half(start) === half(end)
    ? `${shortClock(start)} to ${formatTime(end)}`
    : `${formatTime(start)} to ${formatTime(end)}`;
}

function whenDetail({ timing, activity }: OpenablePlan, day: string): string {
  if (activity.category === "lodging") {
    const { start_time: start, end_time: end } = activity;
    return [
      start && `check in ${formatTime(start)}`,
      end && `check out ${formatTime(end)}`,
    ]
      .filter(Boolean)
      .join(", ");
  }
  const way =
    timing && `${formatDrive(timing.travelMinutes)} from ${timing.from}`;
  return [formatWeekday(day), way].filter(Boolean).join(", ");
}

/** Money and phone numbers aside, what is known of the booking in a line. */
function bookingWords(activity: Activity): string | null {
  const { entry, confirmation, status, phone, url } = activity;
  if (entry) return entry;
  if (confirmation || status === "booked") return "Booked";
  return phone ?? (url ? "Website" : null);
}

/**
 * The other side of the card: at most a handful of rows, one for each thing
 * that is known. Whatever isn't waits behind "Add".
 */
export function EditSide({
  plan,
  activity,
  trip,
  onView,
  onDone,
  places,
  photo,
}: Part & {
  onDone: () => void;
  /** The places it can point to, from `knownPlaces`. */
  places: KnownPlace[];
  photo: OwnPhoto;
}) {
  const [unfolded, setUnfolded] = useState(false);
  const run = usePlanRun();
  const { timing, readyAt } = plan;
  const goes = activity.category === "travel";
  const booking = bookingWords(activity);
  const said = saidGoers(trip.people)(activity);
  const goers = trip.people.filter(({ id }) => goesTo(said, id));
  const someGo = goers.length < trip.people.length;
  const mode = goes ? modeOf(activity) : (activity.travel_mode ?? null);
  // Only what was typed about the way there. An estimate is under the times.
  const wayKnown =
    activity.travel_minutes !== null ||
    activity.spare_minutes !== null ||
    activity.leave_at !== null ||
    (activity.travel_mode !== null && !goes);
  const place = hasTwoPlaces(activity)
    ? [activity.location, activity.arrives_at]
        .map((one) => one?.split(",")[0])
        .filter(Boolean)
        .join(" to ")
    : activity.location;
  const at = places.find(
    ({ kind }) => activity.goes_to !== null && kind === activity.goes_to,
  );
  const [name, ...address] = at
    ? [at.name, at.detail]
    : (activity.location ?? "").split(/,\s*/);

  const looks = trip.looks
    .filter(({ outfit }) => plan.worn.includes(outfit.id))
    .map(({ outfit }) => lookName(outfit, activity));

  // Nobody writes a plan for it, and with more to come that day it is worth
  // one of its own. At the day's end it stands there by itself.
  const wayBack =
    plan.back !== null &&
    !plan.back.ends &&
    wayBackTitle(activity, plan.back.way.to);
  const readyFor = timing?.leaveBy ?? activity.start_time?.slice(0, 5);
  const toAdd: { label: string; icon: LucideIcon; to: () => void }[] = [
    !photo.shown && {
      label: "Photo",
      icon: Camera,
      to: () => onView("picture"),
    },
    !activity.notes && {
      label: "Note",
      icon: StickyNote,
      to: () => onView("note"),
    },
    !booking && {
      label: "Booking",
      icon: Ticket,
      to: () => onView("booking"),
    },
    !place && { label: "Place", icon: MapPin, to: () => onView("place") },
    looks.length === 0 &&
      planKind(activity).outfit !== "never" && {
        label: "Look",
        icon: Shirt,
        to: () => onView("outfits"),
      },
    !wayKnown && {
      label: goes ? "How" : "Getting there",
      icon: Route,
      to: () => onView("getting"),
    },
    !readyAt &&
      readyFor &&
      planKind(activity).outfit !== "never" && {
        label: "Get-ready time",
        icon: AlarmClock,
        to: () => {
          let added: string | null = null;
          setUnfolded(false);
          run(
            "Added “Get ready” before it",
            async () => {
              added = await addGetReady(trip.spaceKey, activity.id, readyFor);
              return added !== null;
            },
            async () => {
              if (added) await removePlan(trip.spaceKey, added);
            },
          );
        },
      },
    wayBack && {
      label: "The way back",
      icon: House,
      to: () => {
        let added: string | null = null;
        setUnfolded(false);
        run(
          `Added “${wayBack}” after it`,
          async () => {
            added = await addWayBack(trip.spaceKey, activity.id);
            return added !== null;
          },
          async () => {
            if (added) await deleteActivity(trip.spaceKey, added);
          },
        );
      },
    },
    !someGo &&
      trip.people.length > 1 && {
        label: "Who’s going",
        icon: Users,
        to: () => onView("who"),
      },
  ].filter((one) => typeof one === "object");

  return (
    <>
      <div className="relative h-[196px] overflow-hidden rounded-t-[inherit]">
        <div className="absolute inset-x-0 -top-[52px] h-[262px]">
          {photo.shown ? (
            <OwnPicture src={photo.shown} />
          ) : (
            <PlanScene plan={activity} scene={plan.scene} withRoom={false} />
          )}
        </div>
        <button
          type="button"
          className="press absolute top-3.5 left-3 flex h-[42px] cursor-pointer items-center gap-2 rounded-[14px] bg-white/86 pr-4 pl-2.75 text-[14.5px] font-extrabold text-[#111114] shadow-[0_0_0_1px_rgb(255_255_255/0.7),0_8px_16px_-8px_rgb(34_58_74/0.5)] backdrop-blur-md before:absolute before:-inset-1"
          onClick={() => onView("picture")}
        >
          <Camera className="size-5" strokeWidth={2} aria-hidden /> Photo
        </button>
        <DoneButton onDone={onDone} />
      </div>
      <div className="px-4 pt-3.5 pb-4">
        <h2 id="opened-plan" tabIndex={-1} className="outline-none">
          <button
            type="button"
            className="flex min-h-11 w-full cursor-pointer items-center gap-3 text-left"
            onClick={() => onView("name")}
          >
            <PlanName title={activity.title} />
            <Pen />
          </button>
        </h2>
        <ul className="mt-1.5">
          <EditRow
            first
            icon={Clock}
            title={whenWords(activity)}
            detail={whenDetail(plan, activity.day)}
            onOpen={() => onView("when")}
          />
          {place && (
            <EditRow
              icon={MapPin}
              title={hasTwoPlaces(activity) ? place : name}
              detail={
                hasTwoPlaces(activity)
                  ? null
                  : address.filter(Boolean).join(", ")
              }
              aside={
                activity.location && <CopyAddress address={activity.location} />
              }
              onOpen={() => onView("place")}
            />
          )}
          {booking && (
            <EditRow
              icon={Ticket}
              title={booking}
              detail={activity.confirmation}
              onOpen={() => onView("booking")}
            />
          )}
          {looks.length > 0 && (
            <EditRow
              icon={Shirt}
              title={looks.join(" and ")}
              onOpen={() => onView("outfits")}
            />
          )}
          {wayKnown && (
            <EditRow
              icon={mode ? TRAVEL_MODES[mode].icon : Route}
              title={
                activity.leave_at
                  ? `Leave ${formatTime(activity.leave_at)}`
                  : (mode && TRAVEL_MODES[mode].label) || "Getting there"
              }
              detail={
                activity.travel_minutes === null
                  ? null
                  : formatDrive(activity.travel_minutes)
              }
              onOpen={() => onView("getting")}
            />
          )}
          {activity.notes && (
            <EditRow
              icon={StickyNote}
              title={activity.notes}
              onOpen={() => onView("note")}
            />
          )}
          {someGo && (
            <EditRow
              icon={Users}
              title={goers.map((person) => person.name).join(" and ")}
              detail="Going"
              onOpen={() => onView("who")}
            />
          )}
        </ul>
        {toAdd.length > 0 &&
          (unfolded ? (
            <div className="mt-2.5 flex flex-wrap gap-2">
              {toAdd.map(({ label, icon, to }) => (
                <Pick key={label} icon={icon} onClick={to}>
                  {label}
                </Pick>
              ))}
            </div>
          ) : (
            <div className="mt-2.5 flex">
              <WideButton
                icon={Plus}
                aria-expanded={false}
                onClick={() => setUnfolded(true)}
              >
                Add
              </WideButton>
            </div>
          ))}
      </div>
    </>
  );
}

/** Large for a short name, and less so the longer it gets. */
export function PlanName({
  title,
  pale,
  short,
  isTight,
}: {
  title: string;
  pale?: boolean;
  /** Takes no more room than its words, for what stands right behind it. */
  isTight?: boolean;
  /** Over one part of the plan, where two lines of it say which plan it is. */
  short?: boolean;
}) {
  const [fontSize, lineHeight] =
    title.length > 40 ? [24, "28px"] : [title.length > 16 ? 28 : 32, "35px"];
  return (
    <span
      className={`as-typed min-w-0 ${isTight ? "" : "flex-1"} font-display text-3xl break-words ${short ? "line-clamp-2" : ""} ${pale ? "text-muted-foreground" : ""}`}
      style={{ fontSize, lineHeight }}
    >
      {title}
    </span>
  );
}

export function OwnPicture({ src }: { src: string }) {
  return (
    // biome-ignore lint/performance/noImgElement: a private photo, already made small on the phone
    <img
      src={src}
      alt="Yours"
      className="[-webkit-touch-callout:default] absolute inset-0 h-full w-full object-cover"
    />
  );
}

/** For a taxi, or a message to someone who comes along. */
function CopyAddress({ address }: { address: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      aria-label={copied ? undefined : "Copy the address"}
      className="press flex h-11 min-w-11 shrink-0 cursor-pointer items-center justify-center rounded-[14px] px-2 text-sm font-bold text-[#302c7c]"
      onClick={async () => {
        await navigator.clipboard.writeText(address);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? "Copied" : <Copy className="size-[19px]" aria-hidden />}
    </button>
  );
}

/** One thing to change, under the plan's name. */
export function PartHead({
  title,
  onDone,
}: {
  title: string;
  onDone: () => void;
}) {
  return (
    <>
      <DoneButton onDone={onDone} />
      <h2
        id="opened-plan"
        tabIndex={-1}
        className="flex min-h-10 items-center pr-25 outline-none"
      >
        <PlanName title={title} short />
      </h2>
    </>
  );
}

/** One line, so Enter is as good as Done. */
export function NamePart({
  activity,
  onDone,
}: Pick<Part, "activity"> & { onDone: () => void }) {
  const { change } = useEdits();
  return (
    <SavedText
      label="Name"
      value={activity.title}
      maxLength={120}
      leads
      onEnter={() => {
        onDone();
        return true;
      }}
      onSave={(title) => change({ title: title ?? "" })}
    />
  );
}

export function NotePart({ activity }: Pick<Part, "activity">) {
  const { change } = useEdits();
  return (
    <SavedText
      label="Note"
      value={activity.notes}
      maxLength={2000}
      lines={5}
      leads
      placeholder="Window table, ask for the chef’s pasta"
      onSave={(notes) => change({ notes })}
    />
  );
}

/** Ways to get to a dinner. A plane is a plan of its own. */
const TO_A_PLAN: TravelMode[] = [
  "drive",
  "ride",
  "walk",
  "shuttle",
  "bus",
  "train",
  "ferry",
];

const asMinutes = (typed: string | null) =>
  typed ? Number.parseInt(typed, 10) || 0 : null;

/**
 * How they get there, how long that takes, what to leave to spare and when
 * to set off. For a train the times are about getting to the station.
 */
export function GettingPart({
  plan,
  activity,
  trip,
}: Pick<Part, "plan" | "activity" | "trip">) {
  const { change } = useEdits();
  const { timing, reaching } = plan;
  const goes = activity.category === "travel";
  const mode = goes
    ? modeOf(activity)
    : (activity.travel_mode ?? timing?.mode ?? trip.tripMode);
  const departs = reaching?.departs ?? null;
  const at = spareAt(departs);
  return (
    <div className="space-y-4">
      {/* biome-ignore lint/a11y/useSemanticElements: these are buttons, not fields */}
      <div role="group" aria-label="How" className="flex flex-wrap gap-2">
        {(goes ? TRAVEL_MODE_VALUES : TO_A_PLAN).map((one) => (
          <Pick
            key={one}
            on={one === mode}
            icon={TRAVEL_MODES[one].icon}
            onClick={() => change({ travel_mode: one })}
          >
            {TRAVEL_MODES[one].label}
          </Pick>
        ))}
      </div>
      {reaching && (
        <div className="grid grid-cols-2 gap-3">
          <SavedText
            // Another way to go starts these afresh.
            key={`takes ${activity.travel_mode}`}
            label={departs ? "Getting there takes" : "It takes"}
            hint="minutes"
            value={activity.travel_minutes?.toString() ?? null}
            maxLength={4}
            inputMode="numeric"
            placeholder={timing?.travelMinutes.toString() ?? "30"}
            onSave={(typed) => change({ travel_minutes: asMinutes(typed) })}
          />
          {reaching.usualSpare !== null && (
            <SavedText
              key={`spare ${activity.travel_mode}`}
              label={at[0].toUpperCase() + at.slice(1)}
              hint="minutes"
              value={activity.spare_minutes?.toString() ?? null}
              maxLength={3}
              inputMode="numeric"
              placeholder={reaching.usualSpare.toString()}
              onSave={(typed) => change({ spare_minutes: asMinutes(typed) })}
            />
          )}
          <SavedText
            label="Leave at"
            type="time"
            value={activity.leave_at?.slice(0, 5) ?? null}
            maxLength={5}
            onSave={(leave_at) => change({ leave_at })}
          />
        </div>
      )}
      {timing && (
        <p className="as-typed text-[15px] font-semibold text-muted-foreground first-letter:uppercase">
          {journeyWords(timing, timing.from)}
          {reaching?.snow &&
            activity.spare_minutes === null &&
            !activity.leave_at &&
            ", more than usual because of snow or ice"}
        </p>
      )}
    </div>
  );
}

/** What was booked, what is needed to get in, and who to call. */
export function BookingPart({
  activity,
  trip,
}: Pick<Part, "activity" | "trip">) {
  const { change, changeWithUndo } = useEdits();
  const { confirmation, phone, url, entry } = activity;
  const booked = activity.status === "booked";
  const over = activity.status === "done" || activity.status === "skipped";
  // Where it was filled in from stays, to say what it did.
  const [hadNoNumber] = useState(!confirmation);
  // A field keeps what was typed in it, so new ones show what was found.
  const [fills, setFills] = useState(0);
  return (
    <div className="space-y-4">
      {!over && hadNoNumber && (
        <FillFrom
          plan={activity}
          trip={trip}
          onFound={async (read) => {
            const fill = fillPlan(activity, read, trip);
            const says = saysOf(fill);
            if (Object.keys(fill.change).length === 0) return { says };
            const takeBack = await changeWithUndo(fill.change);
            if (!takeBack) return null;
            setFills((count) => count + 1);
            return {
              says,
              undo: async () => {
                const worked = await takeBack();
                if (worked) setFills((count) => count + 1);
                return worked;
              },
            };
          }}
        />
      )}
      {(confirmation || phone || url) && (
        <div className="flex flex-wrap gap-2">
          {confirmation && (
            <CopyButton
              text={confirmation}
              label={confirmation}
              className={`${ACTION} as-typed font-mono`}
            />
          )}
          {phone && (
            <OutLink href={`tel:${phone}`} icon={Phone}>
              Call
            </OutLink>
          )}
          {url && (
            <OutLink href={url} icon={ExternalLink}>
              Website
            </OutLink>
          )}
        </div>
      )}
      <SavedText
        key={`number ${fills}`}
        label="Booking number"
        value={confirmation}
        maxLength={80}
        autoCapitalize="characters"
        onSave={(typed) => change({ confirmation: typed })}
      />
      <SavedText
        key={`entry ${fills}`}
        label="Ticket, table or seats"
        value={entry}
        maxLength={120}
        placeholder="Table for 2"
        onSave={(typed) => change({ entry: typed })}
      />
      <div className="flex flex-wrap gap-2">
        {!over && (
          <Pick
            on={booked}
            onClick={() => change({ status: booked ? "planned" : "booked" })}
          >
            Booked
          </Pick>
        )}
        {entry && (
          <Pick
            on={activity.entry_ready}
            onClick={() => change({ entry_ready: !activity.entry_ready })}
          >
            {gotWords(entry)}
          </Pick>
        )}
      </div>
      <div key={fills} className="grid grid-cols-2 gap-3">
        <SavedText
          label="Phone"
          type="tel"
          value={phone}
          maxLength={40}
          onSave={(typed) => change({ phone: typed })}
        />
        <SavedText
          label="Website"
          inputMode="url"
          autoCapitalize="none"
          value={url}
          maxLength={500}
          onSave={(typed) => change({ url: typed })}
        />
      </div>
      {!over && <CancelBy activity={activity} trip={trip} onChange={change} />}
    </div>
  );
}

export function CancelBy({
  activity,
  trip,
  onChange,
}: Pick<Part, "activity" | "trip"> & {
  onChange: (change: PlanChange) => Promise<boolean>;
}) {
  // Far enough back for a hotel that wants to know a month ahead.
  const days = eachDay(addDays(trip.start_date, -60), activity.day).reverse();
  return (
    <div className="grid grid-cols-2 items-end gap-3">
      <label className="block">
        <span className="field-label">Free to cancel until</span>
        <select
          className="input"
          value={activity.cancel_day ?? ""}
          onChange={(event) =>
            onChange({ cancel_day: event.target.value || null })
          }
        >
          <option value="">Not said</option>
          {days.map((day) => (
            <option key={day} value={day}>
              {formatShortDay(day)}
            </option>
          ))}
        </select>
      </label>
      {activity.cancel_day && (
        <SavedText
          label="Time"
          type="time"
          value={activity.cancel_time?.slice(0, 5) ?? null}
          maxLength={5}
          onSave={(cancel_time) => onChange({ cancel_time })}
        />
      )}
    </div>
  );
}

/** Everyone, until someone is tapped off. Never nobody. */
export function WhoPart({
  plan,
  activity,
  trip,
}: Pick<Part, "plan" | "activity" | "trip">) {
  const { change } = useEdits();
  const [isLast, setLast] = useState(false);
  const id = useId();
  const said = saidGoers(trip.people)(activity);
  return (
    // biome-ignore lint/a11y/useSemanticElements: these are buttons, not fields
    <div role="group" aria-labelledby={id}>
      <h3 id={id} className="mb-2 text-[15px] font-bold">
        Who’s going?
      </h3>
      <div className="flex flex-wrap gap-2">
        {trip.people.map((person) => {
          const on = goesTo(said, person.id);
          return (
            <Pick
              key={person.id}
              on={on}
              icon={on ? Check : undefined}
              onClick={() => {
                const goers = afterTap(
                  activity,
                  trip.people,
                  goersOfPlan(plan, trip),
                  person.id,
                );
                setLast(goers === undefined);
                if (goers !== undefined) change({ goers });
              }}
            >
              {person.name}
            </Pick>
          );
        })}
      </div>
      {isLast && (
        <output className="mt-2.5 block text-[15px] font-semibold">
          Someone has to go. If nobody does, skip or delete the plan.
        </output>
      )}
    </div>
  );
}

/** Our pictures by kind first, then a photo of their own. */
export function PicturePart({
  activity,
  photo,
}: Pick<Part, "activity"> & { photo: OwnPhoto }) {
  const { change } = useEdits();
  const picker = useRef<HTMLInputElement>(null);
  return (
    <div className="space-y-4">
      {!photo.shown && (
        // biome-ignore lint/a11y/useSemanticElements: these are buttons, not fields
        <div role="group" aria-label="Kind" className="grid grid-cols-4 gap-2">
          {ACTIVITY_CATEGORY_VALUES.map((category) => {
            const on = category === activity.category;
            return (
              <button
                key={category}
                type="button"
                aria-pressed={on}
                className={`press flex h-[86px] cursor-pointer flex-col items-center justify-center gap-1 rounded-2xl text-[13px] leading-4 font-bold ${
                  on
                    ? "bg-[#302c7c] text-white"
                    : "bg-[#302c7c]/8 hover:bg-[#302c7c]/14"
                }`}
                onClick={() => change({ category })}
              >
                <Image
                  src={planObject({ title: activity.title, category })}
                  alt=""
                  unoptimized
                  className="size-12 object-contain"
                />
                {ACTIVITY_CATEGORIES[category].label}
              </button>
            );
          })}
        </div>
      )}
      <div className="flex gap-2.5">
        {photo.shown && (
          <WideButton icon={Undo} onClick={photo.takeOff}>
            Our picture
          </WideButton>
        )}
        <WideButton icon={Camera} onClick={() => picker.current?.click()}>
          {photo.busy
            ? "Saving…"
            : photo.shown
              ? "Another photo"
              : "Your own photo"}
        </WideButton>
      </div>
      <PastePhoto own={photo} />
      <PhotoPicker ref={picker} own={photo} />
    </div>
  );
}

const ACTION =
  "press inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-[14px] bg-[#302c7c]/8 px-3.5 text-[15px] font-bold text-[#302c7c] hover:bg-[#302c7c]/14";

export function OutLink({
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
      className={ACTION}
    >
      <Icon className="size-[19px] shrink-0" aria-hidden /> {children}
    </a>
  );
}
