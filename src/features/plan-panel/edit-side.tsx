"use client";

import {
  Camera,
  Check,
  ChevronDown,
  ExternalLink,
  type LucideIcon,
  Phone,
  Undo2 as Undo,
} from "lucide-react";
import Image from "next/image";
import { type ReactNode, useId, useRef, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { readTyped } from "@/components/kept-typing";
import { OwnTicketPicture } from "@/features/bookings/ticket-code";
import {
  ACTIVITY_CATEGORIES,
  ACTIVITY_CATEGORY_VALUES,
} from "@/features/itinerary/categories";
import type { PlanChange } from "@/features/itinerary/change-plan";
import { goersIn } from "@/features/itinerary/goers";
import { gotWords } from "@/features/itinerary/in-hand";
import { PastePhoto } from "@/features/photos/paste-photo";
import { PhotoPicker } from "@/features/photos/photo-picker";
import type { OwnPhoto } from "@/features/photos/use-photo";
import { FillFrom } from "@/features/still-open/fill-from";
import { fillPlan, saysOf } from "@/features/still-open/fill-plan";
import {
  modeOf,
  TRAVEL_MODE_VALUES,
  TRAVEL_MODES,
} from "@/features/travel/modes";
import { spareAt } from "@/features/travel/spare";
import { journeyWords } from "@/features/travel/timing";
import { afterTap, goesTo, saidGoers } from "@/features/who-goes/who-goes";
import type { Activity, TravelMode } from "@/lib/database.types";
import { addDays, eachDay, formatShortDay } from "@/lib/dates";
import { DoneButton, Pick, WideButton } from "./parts";
import { SavedText } from "./saved-text";
import { planObject } from "./track";
import type { OpenablePlan, TripFacts } from "./types";
import { useEdits } from "./use-plan-edits";

type Part = {
  plan: OpenablePlan;
  /** The plan as it is with the latest changes. */
  activity: Activity;
  trip: TripFacts;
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

/** Large for a short name, and less so the longer it gets. */
export function PlanName({
  title,
  pale,
  short,
}: {
  title: string;
  pale?: boolean;
  /** Over one part of the plan, where two lines of it say which plan it is. */
  short?: boolean;
}) {
  const [fontSize, lineHeight] =
    title.length > 40 ? [24, "28px"] : [title.length > 16 ? 28 : 32, "35px"];
  return (
    <span
      className={`as-typed min-w-0 flex-1 font-display text-3xl break-words ${short ? "line-clamp-2" : ""} ${pale ? "text-muted-foreground" : ""}`}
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
      className="absolute inset-0 h-full w-full object-cover"
    />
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
      placeholder={
        activity.category === "lodging"
          ? "Room, wifi, door code, parking"
          : "Window table, ask for the chef’s pasta"
      }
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

/** What stands under "More". */
const ENTRY = "Ticket, table or seats";
const PHONE = "Phone";
const WEBSITE = "Website";

/** What was booked, what is needed to get in, and who to call. */
export function BookingPart({
  activity,
  trip,
  ticket,
  startsOnMore = false,
}: Pick<Part, "activity" | "trip"> & {
  /** The picture of its ticket. */
  ticket: string | null;
  /** What is seldom needed stands open, to be filled in. */
  startsOnMore?: boolean;
}) {
  const { change, changeWithUndo, here } = useEdits();
  const more = useId();
  const { confirmation, phone, url, entry } = activity;
  const booked = activity.status === "booked";
  const over = activity.status === "done" || activity.status === "skipped";
  // Where it was filled in from stays, to say what it did.
  const [hadNoNumber] = useState(!confirmation);
  // A field keeps what was typed in it, so new ones show what was found.
  const [fills, setFills] = useState(0);
  // Nobody needs a ticket to get into where they sleep.
  const hasEntry = activity.category !== "lodging" || Boolean(entry);
  const seldom = [
    hasEntry && "seats",
    "phone",
    "website",
    !over && "cancel by",
  ].filter((kind) => kind !== false);
  const [isMore, setMore] = useState(
    () =>
      startsOnMore ||
      knowsMore(activity) ||
      // Typed there and not saved, before the page was loaded afresh.
      [ENTRY, PHONE, WEBSITE].some((label) => readTyped(here + label)),
  );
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
            // What was found is to be seen.
            if (knowsMore(fill.change)) setMore(true);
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
      {/* Before it is booked there is no ticket to take a picture of. */}
      {(ticket || (hasEntry && !over && (confirmation || booked))) && (
        <div className="-my-2 text-[#302c7c]">
          <OwnTicketPicture
            planId={activity.id}
            spaceKey={trip.spaceKey}
            picture={ticket}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-2">
        {/* A number says so already. The word stays, so that nothing below
            it moves away from under a finger. */}
        {!over &&
          (confirmation ? (
            <p className="flex min-h-11 items-center gap-2 pr-2 text-[15px] font-bold text-[#302c7c]">
              <Check className="size-[19px]" strokeWidth={2.4} aria-hidden />
              Booked
            </p>
          ) : (
            <Pick
              on={booked}
              onClick={() => change({ status: booked ? "planned" : "booked" })}
            >
              Booked
            </Pick>
          ))}
        {entry && (
          <Pick
            on={activity.entry_ready}
            onClick={() => change({ entry_ready: !activity.entry_ready })}
          >
            {gotWords(entry)}
          </Pick>
        )}
      </div>
      <div>
        <button
          type="button"
          aria-expanded={isMore}
          aria-controls={more}
          className="flex min-h-11 w-full cursor-pointer items-center gap-2 text-left text-[15px] font-extrabold text-[#302c7c]"
          onClick={() => setMore(!isMore)}
        >
          More
          {!isMore && (
            <span className="min-w-0 flex-1 text-sm font-semibold text-muted-foreground first-letter:uppercase">
              {seldom.join(", ")}
            </span>
          )}
          <ChevronDown
            className={`ml-auto size-5 shrink-0 ${isMore ? "rotate-180" : ""}`}
            strokeWidth={2.2}
            aria-hidden
          />
        </button>
        {/* Always there, so that nothing typed in it goes when it folds. */}
        <div id={more} hidden={!isMore} className="space-y-4 pt-2">
          {hasEntry && (
            <SavedText
              key={`entry ${fills}`}
              label={ENTRY}
              value={entry}
              maxLength={120}
              placeholder="Table for 2"
              onSave={(typed) => change({ entry: typed })}
            />
          )}
          <div key={fills} className="grid grid-cols-2 gap-3">
            <SavedText
              label={PHONE}
              type="tel"
              value={phone}
              maxLength={40}
              onSave={(typed) => change({ phone: typed })}
            />
            <SavedText
              label={WEBSITE}
              inputMode="url"
              autoCapitalize="none"
              value={url}
              maxLength={500}
              onSave={(typed) => change({ url: typed })}
            />
          </div>
          {!over && (
            <CancelBy activity={activity} trip={trip} onChange={change} />
          )}
        </div>
      </div>
    </div>
  );
}

/** Whether something is filled in that stands under "More". */
const knowsMore = ({
  entry,
  phone,
  url,
  cancel_day,
}: Partial<Pick<Activity, "entry" | "phone" | "url" | "cancel_day">>) =>
  Boolean(entry || phone || url || cancel_day);

function CancelBy({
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

export const ACTION =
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
